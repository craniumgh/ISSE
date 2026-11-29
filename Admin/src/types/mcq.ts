export interface MCQOption {
    option: string;
    text: string;
    value: string;
}

export interface MCQQuestion {
    id: number;
    question_id: number;
    question_text: string;
    question_text_en?: string;
    category: string;
    options: MCQOption[];
    display_order: number;
    is_active: boolean | number;
    is_required: boolean | number;
    scoring_weight: number | string;
    created_at: string;
    updated_at: string;
}

export interface MCQUserResult {
    user_id: number;
    email: string;
    mobile_number: string;
    full_name: string | null;
    gender: string | null;
    total_answers: number;
    personality_score: number | null;
    compatibility_tags: string[] | null;
    last_calculated_at: string | null;
}

export interface MCQAnswer {
    answer_id: number;
    user_id: number;
    question_id: number;
    selected_option: string;
    option_value: string;
    option_text: string;
    answered_at: string;
    question_text: string;
    question_text_en: string;
    category: string;
    question_options: MCQOption[];
}

export interface UserMCQDetails {
    answers: MCQAnswer[];
    summary: {
        user_id: number;
        personality_score: number;
        personality_summary?: string;
        compatibility_tags: string[];
        total_questions_answered: number;
        last_calculated_at: string | null;
        created_at: string;
        updated_at: string;
    };
    total_answers: number;
}

export interface MCQStatistic {
    question_id: number;
    question_text: string;
    category: string;
    selected_option: string | null;
    option_value: string | null;
    answer_count: number;
    percentage: string;
    [key: string]: any;
}

export interface MCQCommonTrait {
    trait: string;
    count: number;
    percentage?: string;
}

export interface MCQInsights {
    answer_statistics: MCQStatistic[];
    common_traits: MCQCommonTrait[];
    total_users_with_answers: number;
    total_active_questions: number;
    average_answers_per_user: number;
}
