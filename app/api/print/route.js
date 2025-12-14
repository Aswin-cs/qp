import connectDb from "@/db/connectDb";
import QpPatern from "@/models/qp_patern";
import { NextResponse } from "next/server";

export async function GET() {
    try {
        await connectDb();
        // Aggregate to get available marks and their total question counts
        const stats = await QpPatern.aggregate([
            { $unwind: "$questions" },
            { $group: { _id: "$Maximum_Marks", total: { $sum: 1 } } },
            { $sort: { _id: 1 } }
        ]);

        // Map to simple structure if needed, or send rich objects
        // Old frontend expects just marks array. Let's send rich objects and marks array for compat.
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
        const { requests } = await req.json();

        if (!requests || !Array.isArray(requests)) {
            return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
        }

        const paper = [];

        for (const item of requests) {
            const { mark, count } = item;
            if (count > 0) {

                // 1. Get exact total count in DB for this mark
                const totalStats = await QpPatern.aggregate([
                    { $match: { Maximum_Marks: Number(mark) } },
                    { $unwind: "$questions" },
                    { $count: "total" }
                ]);
                const totalAvailable = totalStats.length > 0 ? totalStats[0].total : 0;

                // 2. Fetch Questions (Randomly)
                const randomQuestions = await QpPatern.aggregate([
                    { $match: { Maximum_Marks: Number(mark) } },
                    { $unwind: "$questions" },
                    { $sample: { size: Number(count) } },
                    { $project: { _id: 0, question: "$questions" } }
                ]);

                const qList = randomQuestions.map(q => q.question);

                // 3. Determine if "OR" logic applies
                // Condition: Requested count equals Total Available (and total > 1 to allow splitting)
                // User asked: "if no of questions==8 and in db it contains only 8".
                const hasOrOption = (qList.length === totalAvailable && totalAvailable > 1);

                if (qList.length > 0) {
                    paper.push({
                        mark: mark,
                        questions: qList,
                        hasOrOption: hasOrOption
                    });
                }
            }
        }

        return NextResponse.json({ paper }, { status: 200 });

    } catch (error) {
        console.error("Error generating paper:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
