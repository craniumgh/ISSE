// Frontend-only contact service
export const useCreateContactSubmission = () => {
    return {
        mutateAsync: async (data) => {
            console.log("Mock contact submission:", data);
            return { success: true, message: "Thank you for your message! We will get back to you soon." };
        },
        isLoading: false
    };
};

export const useAdminContactSubmissions = () => {
    return { data: { success: true, data: [] }, isLoading: false };
};
