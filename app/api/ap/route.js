import connectDb from "@/db/connectDb";
import QpPatern from "@/models/qp_patern";
import { NextResponse } from "next/server";

export async function POST(req) {
    try {
        // Assuming connectDb establishes connection. 
        // Mongoose buffers commands, so even if it returns void (fire-and-forget), 
        // subsequent model calls usually wait or start connection.


        const body = await req.json();
        const { Maximum_Marks, questions } = body;
        await connectDb();
        // Validate request body loosely before mongoose
        if (!Maximum_Marks || !questions) {
            return NextResponse.json(
                { error: "Maximum_Marks and questions are required." },
                { status: 400 }
            );
        }

        // Convert Maximum_Marks to number if it's a string like "3marks"
        // Extract digits
        let parsedMarks = Maximum_Marks;
        if (typeof Maximum_Marks === 'string') {
            const match = Maximum_Marks.match(/\d+/);
            if (match) {
                parsedMarks = parseInt(match[0], 10);
            }
        }

        const newData = await QpPatern.create({
            Maximum_Marks: parsedMarks,
            questions: questions
        });

        return NextResponse.json({ message: "Data saved successfully", data: newData }, { status: 201 });
    } catch (error) {
        console.error("Error in /api/ap:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
