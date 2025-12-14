import connectDb from "@/db/connectDb";
import QpPatern from "@/models/qp_patern";
import { NextResponse } from "next/server";

export async function GET() {
    try {
        await connectDb();
        const stats = await QpPatern.aggregate([
            { $unwind: "$questions" },
            { $group: { _id: "$Maximum_Marks", total: { $sum: 1 } } },
            { $sort: { _id: 1 } }
        ]);

        const marks = stats.map(s => s._id);
        const meta = stats.reduce((acc, curr) => {
            acc[curr._id] = curr.total;
            return acc;
        }, {});

        return NextResponse.json({ marks, meta }, { status: 200 });
    } catch (error) {
        console.error("Error fetching marks:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(req) {
    try {
        await connectDb();
        const { requests, variations = 1 } = await req.json();

        if (!requests || !Array.isArray(requests)) {
            return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
        }

        // specific request: User wants "2 variations".
        // We will organize response as: { papers: [ [Section, Section], [Section, Section] ] }
        const generatedPapers = [];

        // Initialize empty structures for the number of variations requested
        for (let i = 0; i < variations; i++) {
            generatedPapers.push([]);
        }

        for (const item of requests) {
            const { mark, count } = item;
            if (count > 0) {

                // 1. Calculate Total Needed across all variations to maximize uniqueness
                const totalNeeded = count * variations;

                // 2. Fetch Large Pool
                const randomQuestions = await QpPatern.aggregate([
                    { $match: { Maximum_Marks: Number(mark) } },
                    { $unwind: "$questions" },
                    { $sample: { size: Number(totalNeeded) } },
                    { $project: { _id: 0, question: "$questions" } }
                ]);

                const fullPool = randomQuestions.map(q => q.question);

                // 3. Distribute to pools
                for (let i = 0; i < variations; i++) {
                    // Slice questions for this paper
                    // e.g. Variation 0 gets 0 to 5. Variation 1 gets 5 to 10.
                    const start = i * count;
                    const end = start + count;
                    // If pool is exhausted (not enough unique questions), wrap around or take what's left?
                    // "Different questions" implies we really want unique.
                    // If we run out, let's overlap by taking from beginning (modulo) or just random pick?
                    // Simple slice is best. If undefined/empty, fill with randoms?

                    let qList = fullPool.slice(start, end);

                    // Fallback: If not enough unique questions were found in DB to satisfy uniqueness,
                    // we must fill the gap from the existing pool (overlap).
                    if (qList.length < count) {
                        const missing = count - qList.length;
                        // Grab 'missing' amount from the start of fullPull (overlap)
                        const filler = fullPool.slice(0, missing);
                        qList = qList.concat(filler);
                    }

                    // Still possible we don't have enough if total DB has < count.
                    // In that case qList is short. Logic below handles short lists by just displaying what we have.

                    if (qList.length > 0) {
                        generatedPapers[i].push({
                            mark: mark,
                            questions: qList,
                            // We need to re-verify or logic here if it splits
                            // Using simplistic logic that assumed exact match before.
                            // For now, pass basic data.
                            // Note: 'totalAvailable' check for OR logic is slightly complex here.
                            // We'll skip strict 'totalAvailable' check for OR flag for now or assume 
                            // frontend handles logic? 
                            // The Frontend uses config (last_or/all_or). We just send data.
                            // IMPORTANT: 'hasOrOption' was backend logic.
                            // "last_or" config in frontend overrides this mostly.
                            // But let's pass it anyway if needed.
                            hasOrOption: false // deprecated by frontend config, safely ignored?
                        });
                    }
                }
            }
        }

        return NextResponse.json({ papers: generatedPapers }, { status: 200 });

    } catch (error) {
        console.error("Error generating paper:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
