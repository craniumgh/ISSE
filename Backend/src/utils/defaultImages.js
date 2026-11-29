const DEFAULT_CATEGORY_IMAGE_PATH = "/images/default-category.svg";

export const getDefaultCategoryImageUrl = () => {
  if (process.env.DEFAULT_CATEGORY_IMAGE_URL) {
    return process.env.DEFAULT_CATEGORY_IMAGE_URL;
  }

  return `${process.env.APP_URL || "http://localhost:4000"}${DEFAULT_CATEGORY_IMAGE_PATH}`;
};

export const normalizeCategoryImage = (category) => {
  if (!category) return category;

  return {
    ...category,
    image: typeof category.image === "string" && category.image.trim()
      ? category.image
      : getDefaultCategoryImageUrl(),
  };
};

export const normalizeCategoryImages = (categories) => {
  if (!Array.isArray(categories)) return [];
  return categories.map(normalizeCategoryImage);
};
