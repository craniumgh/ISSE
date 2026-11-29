import {
    MCQQuestion,
    MCQOption,
    MCQUserResult,
    MCQAnswer,
    UserMCQDetails,
    MCQStatistic,
    MCQCommonTrait,
    MCQInsights
} from "@/types/mcq";

// --- Mock Data ---

export let mockQuestions: MCQQuestion[] = [
    {
        id: 15,
        question_id: 15,
        question_text: "What is your preferred way of spending a weekend?",
        question_text_en: "",
        category: "lifestyle",
        options: [
            {
                option: "A",
                text: "Hiking and outdoors",
                value: "outdoorsy"
            },
            {
                option: "B",
                text: "Reading a book at home",
                value: "introvert"
            }
        ],
        display_order: 1,
        is_active: true,
        is_required: true,
        scoring_weight: 1.0,
        created_at: "2023-10-27T10:00:00.000Z",
        updated_at: "2023-10-27T10:00:00.000Z"
    },
    {
        id: 16,
        question_id: 16,
        question_text: "How do you handle conflict?",
        category: "conflict_resolution",
        options: [
            { option: "A", text: "Discuss immediately", value: "direct" },
            { option: "B", text: "Take time to cool off", value: "calm" }
        ],
        display_order: 2,
        is_active: true,
        is_required: true,
        scoring_weight: 1.0,
        created_at: "2023-10-28T10:00:00.000Z",
        updated_at: "2023-10-28T10:00:00.000Z"
    }
];

export let mockUserResults: MCQUserResult[] = [
    {
        user_id: 101,
        email: "rahul@example.com",
        mobile_number: "9876543210",
        gender: "Male",
        full_name: "Rahul Kumar",
        total_answers: 10,
        personality_score: 75,
        compatibility_tags: ["introvert", "creative"],
        last_calculated_at: "2023-10-28T12:00:00.000Z"
    },
    {
        user_id: 102,
        email: "priya@example.com",
        mobile_number: "9876543211",
        gender: "Female",
        full_name: "Priya Singh",
        total_answers: 15,
        personality_score: 82,
        compatibility_tags: ["outdoorsy", "ambitious"],
        last_calculated_at: "2023-10-29T09:30:00.000Z"
    }
];

// Helper to generate IDs
export const getNextQuestionId = () => {
    const maxId = mockQuestions.reduce((max, q) => Math.max(max, q.id), 0);
    return maxId + 1;
};
