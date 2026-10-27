import { Category, Authority } from '@/lib/types';

// Map AI category to database category
export const mapCategoryToDB = (aiCategory: string): Category => {
  const normalized = aiCategory.toUpperCase().trim();
  
  // Primary categories - check first
  if (normalized === 'WATER' || normalized === 'المياه') return 'WATER';
  if (normalized === 'ELECTRICITY' || normalized === 'الكهرباء') return 'ELECTRICITY';
  if (normalized === 'SECURITY' || normalized === 'الامن' || normalized === 'الأمن') return 'SECURITY';
  if (normalized === 'MUNICIPALITIES' || normalized === 'البلديات') return 'MUNICIPALITIES';
  
  // Secondary categories
  if (normalized === 'SERVICES') return 'SERVICES';
  if (normalized === 'INFRASTRUCTURE') return 'INFRASTRUCTURE';
  if (normalized === 'DEVELOPMENT_SUGGESTIONS' || normalized === 'DEVELOPMENT SUGGESTION') return 'DEVELOPMENT_SUGGESTIONS';
  if (normalized === 'OTHER') return 'other';
  
  // Fallback based on keywords - prioritize primary categories
  const lower = aiCategory.toLowerCase();
  if (lower.includes('water') || lower.includes('مياه') || lower.includes('ماء') || lower.includes('أنابيب') || lower.includes('تسرب')) return 'WATER';
  if (lower.includes('electric') || lower.includes('كهرب') || lower.includes('طاقة') || lower.includes('انقطاع')) return 'ELECTRICITY';
  if (lower.includes('security') || lower.includes('أمن') || lower.includes('أمان') || lower.includes('شرطة') || lower.includes('طوارئ')) return 'SECURITY';
  if (lower.includes('municipal') || lower.includes('بلدية') || lower.includes('شوارع') || lower.includes('حدائق') || lower.includes('نفايات')) return 'MUNICIPALITIES';
  
  return 'other'; // Default fallback
};

// Map AI category to authority
export const mapCategoryToAuthority = (aiCategory: string): Authority => {
  const normalized = aiCategory.toUpperCase().trim();
  if (normalized === 'WATER' || normalized === 'المياه') return 'Water Utility';
  if (normalized === 'ELECTRICITY' || normalized === 'الكهرباء') return 'Electricity Utility';
  if (normalized === 'SECURITY' || normalized === 'الامن' || normalized === 'الأمن') return 'Government and Public Service Entities';
  if (normalized === 'MUNICIPALITIES' || normalized === 'البلديات') return 'Municipalities';
  
  // Fallback based on keywords
  const lower = aiCategory.toLowerCase();
  if (lower.includes('water') || lower.includes('مياه')) return 'Water Utility';
  if (lower.includes('electric') || lower.includes('كهرب')) return 'Electricity Utility';
  if (lower.includes('security') || lower.includes('أمن')) return 'Government and Public Service Entities';
  if (lower.includes('municipal') || lower.includes('بلدية')) return 'Municipalities';
  
  return 'Municipalities'; // Default fallback
};

// Generate random Saudi phone number
export const generateRandomPhoneNumber = (): string => {
  // Format: +9665XXXXXXXX
  const randomDigits = Math.floor(10000000 + Math.random() * 90000000);
  return `+9665${randomDigits}`;
};

