import mongoose from "mongoose";

const QpPaternSchema = new mongoose.Schema({
    Maximum_Marks: {
        type: Number,
        required: [true, "Maximum Marks is required"],
        validate: {
            validator: function (v) {
                return v >= 0;
            },
            message: "Maximum Marks should be greater than or equal to 0"
        }
    },
    questions: {
        type: [String],
        required: [true, "Questions is required"],
    }
});

const QpPatern = mongoose.models.QpPatern || mongoose.model("QpPatern", QpPaternSchema);

export default QpPatern;