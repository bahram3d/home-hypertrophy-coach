export type FoodSeed = {
  name: string;
  category: string;
  per100g: { calories: number; protein: number; carbs: number; fat: number };
  servingGrams: number;
  servingLabel: string;
};

export const FOODS: FoodSeed[] = [
  { name: "Eggs, whole", category: "protein", per100g: { calories: 143, protein: 12.6, carbs: 0.7, fat: 9.5 }, servingGrams: 100, servingLabel: "2 medium eggs" },
  { name: "Chicken breast, cooked", category: "protein", per100g: { calories: 165, protein: 31, carbs: 0, fat: 3.6 }, servingGrams: 150, servingLabel: "1 cooked breast" },
  { name: "Salmon, cooked", category: "protein", per100g: { calories: 208, protein: 20, carbs: 0, fat: 13 }, servingGrams: 140, servingLabel: "1 fillet" },
  { name: "White fish (cod), cooked", category: "protein", per100g: { calories: 82, protein: 18, carbs: 0, fat: 0.7 }, servingGrams: 150, servingLabel: "1 fillet" },
  { name: "Greek yogurt, 2%", category: "dairy", per100g: { calories: 73, protein: 10, carbs: 4, fat: 2 }, servingGrams: 170, servingLabel: "1 small tub" },
  { name: "Cottage cheese, 2%", category: "dairy", per100g: { calories: 84, protein: 11, carbs: 4.3, fat: 2.3 }, servingGrams: 150, servingLabel: "½ cup" },
  { name: "Milk, 2%", category: "dairy", per100g: { calories: 50, protein: 3.3, carbs: 4.8, fat: 2 }, servingGrams: 250, servingLabel: "1 cup" },
  { name: "Oats, dry", category: "carbohydrate", per100g: { calories: 389, protein: 16.9, carbs: 66, fat: 6.9 }, servingGrams: 50, servingLabel: "½ cup dry" },
  { name: "Rice, cooked", category: "carbohydrate", per100g: { calories: 130, protein: 2.7, carbs: 28, fat: 0.3 }, servingGrams: 180, servingLabel: "1 cup cooked" },
  { name: "Potato, boiled", category: "carbohydrate", per100g: { calories: 87, protein: 1.9, carbs: 20, fat: 0.1 }, servingGrams: 200, servingLabel: "1 medium potato" },
  { name: "Sweet potato, baked", category: "carbohydrate", per100g: { calories: 86, protein: 1.6, carbs: 20, fat: 0.1 }, servingGrams: 200, servingLabel: "1 medium" },
  { name: "Whole wheat bread", category: "carbohydrate", per100g: { calories: 247, protein: 13, carbs: 41, fat: 3.4 }, servingGrams: 36, servingLabel: "1 slice" },
  { name: "Lentils, cooked", category: "legume", per100g: { calories: 116, protein: 9, carbs: 20, fat: 0.4 }, servingGrams: 200, servingLabel: "1 cup" },
  { name: "Tofu, firm", category: "protein", per100g: { calories: 144, protein: 17, carbs: 3, fat: 9 }, servingGrams: 150, servingLabel: "½ block" },
  { name: "Broccoli, steamed", category: "vegetable", per100g: { calories: 34, protein: 2.8, carbs: 7, fat: 0.4 }, servingGrams: 150, servingLabel: "1 cup" },
  { name: "Mixed vegetables", category: "vegetable", per100g: { calories: 65, protein: 3, carbs: 12, fat: 0.5 }, servingGrams: 150, servingLabel: "1 cup" },
  { name: "Banana", category: "fruit", per100g: { calories: 89, protein: 1.1, carbs: 23, fat: 0.3 }, servingGrams: 118, servingLabel: "1 medium" },
  { name: "Mixed berries", category: "fruit", per100g: { calories: 57, protein: 0.7, carbs: 14, fat: 0.3 }, servingGrams: 140, servingLabel: "1 cup" },
  { name: "Apple", category: "fruit", per100g: { calories: 52, protein: 0.3, carbs: 14, fat: 0.2 }, servingGrams: 180, servingLabel: "1 medium" },
  { name: "Almonds", category: "fat", per100g: { calories: 579, protein: 21, carbs: 22, fat: 50 }, servingGrams: 25, servingLabel: "small handful" },
  { name: "Walnuts", category: "fat", per100g: { calories: 654, protein: 15, carbs: 14, fat: 65 }, servingGrams: 20, servingLabel: "small handful" },
  { name: "Peanut butter", category: "fat", per100g: { calories: 588, protein: 25, carbs: 20, fat: 50 }, servingGrams: 25, servingLabel: "1 tbsp" },
  { name: "Olive oil", category: "fat", per100g: { calories: 884, protein: 0, carbs: 0, fat: 100 }, servingGrams: 14, servingLabel: "1 tbsp" },
  { name: "Whey protein powder", category: "supplement", per100g: { calories: 400, protein: 80, carbs: 8, fat: 6 }, servingGrams: 30, servingLabel: "1 scoop" },
];

export const MEALS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type Meal = (typeof MEALS)[number];
