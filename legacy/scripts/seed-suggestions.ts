/**
 * Seed Script for Development Suggestions (اقتراحات التطوير)
 * Generates realistic development suggestions from Saudi citizens
 * 
 * Run with: npm run seed:suggestions
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { join } from 'path';

// Load .env file manually
const envPath = join(process.cwd(), '.env');
try {
    const envContent = readFileSync(envPath, 'utf-8');
    for (const line of envContent.split('\n')) {
        const trimmedLine = line.trim();
        if (trimmedLine && !trimmedLine.startsWith('#')) {
            const [key, ...valueParts] = trimmedLine.split('=');
            if (key && valueParts.length > 0) {
                process.env[key.trim()] = valueParts.join('=').trim();
            }
        }
    }
} catch (e) {
    console.error('❌ Could not load .env file');
}

// Load environment variables
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Missing Supabase environment variables');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// ============ REALISTIC SAUDI DATA ============

// Common Saudi first names (male)
const maleFirstNames = [
    'محمد', 'أحمد', 'عبدالله', 'خالد', 'سعود', 'فهد', 'سلطان', 'عبدالرحمن',
    'ناصر', 'تركي', 'بندر', 'فيصل', 'سعد', 'مشاري', 'ماجد', 'وليد',
    'عمر', 'يوسف', 'إبراهيم', 'علي', 'حمد', 'صالح', 'عبدالعزيز', 'منصور'
];

// Common Saudi first names (female)
const femaleFirstNames = [
    'نورة', 'فاطمة', 'سارة', 'منى', 'أمل', 'هند', 'ريم', 'لمى',
    'دانة', 'لينا', 'مها', 'عبير', 'سلمى', 'هيفاء', 'نوف', 'غادة'
];

// Common Saudi family names
const familyNames = [
    'الغامدي', 'القحطاني', 'الدوسري', 'العتيبي', 'الشمري', 'الحربي', 'المطيري',
    'الزهراني', 'السبيعي', 'الشهري', 'العمري', 'الخالدي', 'الحمادي', 'اليامي',
    'الشهراني', 'البلوي', 'الجهني', 'العنزي', 'الرشيدي', 'السلمي',
    'المالكي', 'الأسمري', 'الحازمي', 'البقمي', 'الثبيتي', 'القرني'
];

// Saudi cities with their districts (Eastern Province Only)
const citiesAndDistricts: Record<string, { districts: string[], neighborhoods: string[] }> = {
    'الدمام': {
        districts: ['الفيصلية', 'الخليج', 'الشاطئ الغربي', 'النخيل', 'العزيزية', 'الروضة'],
        neighborhoods: ['حي الفيصلية', 'حي الخليج الشمالي']
    },
    'الخبر': {
        districts: ['الحزام الذهبي', 'الخزامى', 'الراكة', 'الثقبة', 'العليا'],
        neighborhoods: ['حي الحزام الذهبي', 'حي الخزامى']
    },
    'الظهران': {
        districts: ['الدوحة', 'الدانة', 'القصور', 'الجامعة'],
        neighborhoods: ['حي الدوحة', 'حي الدانة']
    },
    'النعيرية': {
        districts: ['الفيصلية', 'المحمدية', 'الزهور'],
        neighborhoods: ['حي الفيصلية']
    },
    'حفر الباطن': {
        districts: ['الربوة', 'الخالدية', 'العزيزية'],
        neighborhoods: ['حي الربوة']
    },
    'الاحساء': {
        districts: ['المبرز', 'الهفوف', 'العيون'],
        neighborhoods: ['حي المبرز', 'حي الهفوف']
    },
    'الجبيل': {
        districts: ['الفناتير', 'جلمودة', 'الاندلس'],
        neighborhoods: ['حي الفناتير']
    },
    'الخفجي': {
        districts: ['الريان', 'الخالدية', 'العزيزية'],
        neighborhoods: ['حي الريان']
    },
    'القطيف': {
        districts: ['تاروت', 'سيهات', 'صفوى'],
        neighborhoods: ['حي تاروت']
    }
};

// Development Suggestions - Realistic proposals from citizens
const developmentSuggestions = [
    // Transportation & Roads
    {
        reason: 'اقتراح إنشاء مسارات للدراجات الهوائية',
        summary: 'اقتراح لإنشاء مسارات آمنة للدراجات الهوائية في الأحياء السكنية لتشجيع الرياضة وتقليل الازدحام',
        transcript: 'السلام عليكم، عندي اقتراح مهم. نحتاج مسارات خاصة للدراجات الهوائية في الأحياء. هذا راح يشجع الناس على الرياضة ويقلل استخدام السيارات في المشاوير القصيرة. كثير من الشباب يحبون يسوقون دراجات بس الشوارع خطيرة عليهم.'
    },
    {
        reason: 'اقتراح تطوير نظام النقل العام',
        summary: 'اقتراح لتوسيع شبكة الحافلات العامة وزيادة عدد المحطات في الأحياء السكنية',
        transcript: 'مساء الخير، أقترح توسيع شبكة المواصلات العامة. الحافلات قليلة والمحطات بعيدة عن الأحياء. لو زادت المحطات والرحلات، الناس راح تستخدم المواصلات العامة أكثر وتقل الزحمة.'
    },
    {
        reason: 'اقتراح إنشاء مواقف سيارات ذكية',
        summary: 'اقتراح لتطوير مواقف سيارات ذكية مع تطبيق يوضح الأماكن المتاحة',
        transcript: 'عندي فكرة حلوة. ليش ما نسوي مواقف سيارات ذكية يكون عندها تطبيق يوريك الأماكن الفاضية؟ هذا راح يوفر وقت الناس ويقلل الدوران في الشوارع بحثاً عن موقف.'
    },

    // Technology & Digital Services
    {
        reason: 'اقتراح تطبيق موحد للخدمات الحكومية',
        summary: 'اقتراح لإنشاء تطبيق واحد يجمع كل الخدمات الحكومية بدل التنقل بين التطبيقات',
        transcript: 'السلام عليكم، أقترح تطبيق واحد يجمع كل الخدمات الحكومية. الحين عندنا أبشر وتوكلنا وصحتي وغيرها كثير. لو كلها في مكان واحد راح تسهل على المواطن كثير.'
    },
    {
        reason: 'اقتراح خدمة دفع إلكتروني موحدة',
        summary: 'اقتراح توحيد طرق الدفع الإلكتروني للمستحقات الحكومية',
        transcript: 'أقترح توحيد الدفع الإلكتروني. كل جهة حكومية عندها طريقة دفع مختلفة. لو صار نظام موحد للدفع راح يسهل المعاملات ويقلل الأخطاء.'
    },
    {
        reason: 'اقتراح تطوير الإنترنت في المناطق النائية',
        summary: 'اقتراح لتحسين خدمات الإنترنت في القرى والمناطق البعيدة',
        transcript: 'مرحبا، الإنترنت في القرى ضعيف جداً. نحتاج تحسين الخدمة عشان الطلاب يقدرون يتعلمون أونلاين والناس تقدر تنجز معاملاتها الإلكترونية.'
    },

    // Education
    {
        reason: 'اقتراح برامج تدريب مهني للشباب',
        summary: 'اقتراح لإنشاء مراكز تدريب مهني مجانية للشباب في مجالات مطلوبة بسوق العمل',
        transcript: 'السلام عليكم، أقترح إنشاء مراكز تدريب مهني مجانية للشباب. كثير من الشباب يحتاجون مهارات عملية مثل البرمجة والتصميم والصيانة. هذا راح يساعدهم يلقون وظائف.'
    },
    {
        reason: 'اقتراح تطوير المكتبات العامة',
        summary: 'اقتراح لتحديث المكتبات العامة وتزويدها بموارد رقمية',
        transcript: 'المكتبات العامة تحتاج تطوير. نحتاج كتب جديدة وأجهزة كمبيوتر وإنترنت مجاني. المكتبة لازم تكون مكان جذاب للقراءة والدراسة.'
    },
    {
        reason: 'اقتراح فصول دراسية مسائية للكبار',
        summary: 'اقتراح لتقديم برامج تعليمية مسائية للكبار الراغبين في إكمال تعليمهم',
        transcript: 'كثير من الكبار ما أكملوا تعليمهم ويبون يتعلمون. أقترح فصول مسائية تناسب أوقات فراغهم. هذا راح يساعد الناس تطور نفسها.'
    },

    // Health & Environment
    {
        reason: 'اقتراح زيادة المساحات الخضراء',
        summary: 'اقتراح لزراعة أشجار أكثر وإنشاء حدائق صغيرة في الأحياء',
        transcript: 'أقترح زيادة المساحات الخضراء في الأحياء. نحتاج أشجار ظل وحدائق صغيرة. هذا راح يحسن جودة الهواء ويوفر أماكن للعائلات.'
    },
    {
        reason: 'اقتراح محطات شحن سيارات كهربائية',
        summary: 'اقتراح لنشر محطات شحن السيارات الكهربائية في المدن',
        transcript: 'السلام عليكم، السيارات الكهربائية بدأت تنتشر بس مافي محطات شحن كافية. أقترح نشر محطات شحن في الأماكن العامة والمولات عشان نشجع الناس على استخدام السيارات الصديقة للبيئة.'
    },
    {
        reason: 'اقتراح برنامج لفرز النفايات',
        summary: 'اقتراح لتطبيق نظام فرز النفايات وإعادة التدوير في الأحياء',
        transcript: 'ليش ما نطبق نظام فرز النفايات في الأحياء؟ حاويات للبلاستيك وحاويات للورق وحاويات للزجاج. هذا راح يساعد البيئة ويقلل النفايات.'
    },
    {
        reason: 'اقتراح عيادات صحية متنقلة',
        summary: 'اقتراح لتشغيل عيادات متنقلة تخدم الأحياء البعيدة عن المستشفيات',
        transcript: 'بعض الأحياء بعيدة عن المستشفيات. أقترح عيادات صحية متنقلة تزور الأحياء أسبوعياً لتقديم الفحوصات الأساسية والتطعيمات.'
    },

    // Culture & Entertainment
    {
        reason: 'اقتراح إنشاء مراكز ثقافية',
        summary: 'اقتراح لإنشاء مراكز ثقافية تقدم فعاليات فنية ومعارض',
        transcript: 'نحتاج مراكز ثقافية في كل حي تقدم فعاليات فنية ومعارض وورش عمل. هذا راح يثري الحياة الثقافية ويوفر أماكن للشباب يطورون مواهبهم.'
    },
    {
        reason: 'اقتراح مهرجانات شعبية دورية',
        summary: 'اقتراح لتنظيم مهرجانات تراثية شهرية للحفاظ على الثقافة السعودية',
        transcript: 'أقترح تنظيم مهرجانات تراثية شهرية في الحدائق العامة. فيها أكلات شعبية وعروض فلكلورية وحرف يدوية. هذا راح يحافظ على تراثنا ويجمع العائلات.'
    },
    {
        reason: 'اقتراح أندية رياضية مجانية',
        summary: 'اقتراح لإنشاء أندية رياضية مجانية أو برسوم رمزية في الأحياء',
        transcript: 'السلام عليكم، الأندية الرياضية أسعارها عالية. أقترح إنشاء أندية رياضية حكومية مجانية أو برسوم رمزية عشان الكل يقدر يمارس الرياضة.'
    },
    {
        reason: 'اقتراح سينما عائلية بأسعار مخفضة',
        summary: 'اقتراح لتوفير عروض سينمائية عائلية بأسعار مناسبة',
        transcript: 'السينما غالية على العائلات الكبيرة. أقترح عروض سينمائية عائلية يوم في الأسبوع بأسعار مخفضة عشان الكل يقدر يستمتع.'
    },

    // Social Services
    {
        reason: 'اقتراح مراكز دعم نفسي مجانية',
        summary: 'اقتراح لتوفير خدمات استشارات نفسية مجانية للمحتاجين',
        transcript: 'الصحة النفسية مهمة. أقترح مراكز دعم نفسي مجانية أو بأسعار رمزية. كثير ناس يحتاجون مساعدة نفسية بس ما يقدرون يدفعون.'
    },
    {
        reason: 'اقتراح برنامج رعاية المسنين',
        summary: 'اقتراح لتطوير برنامج زيارات منزلية لكبار السن المحتاجين',
        transcript: 'كبار السن اللي عايشين لوحدهم يحتاجون رعاية. أقترح برنامج متطوعين يزورونهم ويساعدونهم في احتياجاتهم اليومية.'
    },
    {
        reason: 'اقتراح حضانات أطفال حكومية',
        summary: 'اقتراح لإنشاء حضانات حكومية بأسعار رمزية للأمهات العاملات',
        transcript: 'الأمهات العاملات يحتاجون حضانات بأسعار معقولة. أقترح حضانات حكومية في كل حي بأسعار رمزية وجودة عالية.'
    },

    // Economy & Employment
    {
        reason: 'اقتراح دعم المشاريع الصغيرة',
        summary: 'اقتراح لتسهيل إجراءات وتمويل المشاريع الصغيرة للشباب',
        transcript: 'الشباب عندهم أفكار مشاريع بس الإجراءات معقدة والتمويل صعب. أقترح تسهيل فتح المشاريع الصغيرة وتوفير قروض بدون فوائد.'
    },
    {
        reason: 'اقتراح معارض توظيف شهرية',
        summary: 'اقتراح لتنظيم معارض توظيف شهرية تجمع الباحثين عن عمل بالشركات',
        transcript: 'أقترح معارض توظيف شهرية في كل مدينة. هذا راح يساعد الباحثين عن عمل يتواصلون مباشرة مع الشركات.'
    },
    {
        reason: 'اقتراح تدريب النساء في مجالات تقنية',
        summary: 'اقتراح لبرامج تدريب مجانية للنساء في مجالات التقنية والبرمجة',
        transcript: 'النساء يحتاجون فرص أكثر في مجال التقنية. أقترح برامج تدريب مجانية للنساء في البرمجة والتصميم والتسويق الرقمي.'
    },

    // Infrastructure
    {
        reason: 'اقتراح تحسين الإضاءة في الشوارع',
        summary: 'اقتراح لتركيب إضاءة LED موفرة للطاقة في جميع الشوارع',
        transcript: 'بعض الشوارع مظلمة بالليل وتسبب حوادث. أقترح تركيب إضاءة LED قوية وموفرة للطاقة في كل الشوارع.'
    },
    {
        reason: 'اقتراح تطوير الأرصفة',
        summary: 'اقتراح لتوسيع الأرصفة وجعلها مناسبة لذوي الاحتياجات الخاصة',
        transcript: 'الأرصفة ضيقة وغير مناسبة للكراسي المتحركة وعربات الأطفال. أقترح توسيعها وتجهيزها بمنحدرات لذوي الاحتياجات الخاصة.'
    },
    {
        reason: 'اقتراح تركيب كاميرات مراقبة',
        summary: 'اقتراح لتركيب كاميرات مراقبة في الأحياء السكنية لزيادة الأمان',
        transcript: 'أقترح تركيب كاميرات مراقبة في الشوارع الرئيسية والحدائق. هذا راح يزيد الأمان ويساعد في كشف الجرائم.'
    },
    {
        reason: 'اقتراح محطات شحن للجوالات',
        summary: 'اقتراح لتوفير محطات شحن مجانية للهواتف في الأماكن العامة',
        transcript: 'في الأماكن العامة والمولات والحدائق، أقترح توفير محطات شحن مجانية للجوالات. خدمة بسيطة بس مفيدة جداً للناس.'
    },
    {
        reason: 'اقتراح نوافير مياه شرب عامة',
        summary: 'اقتراح لتركيب نوافير مياه شرب مبردة في الأماكن العامة',
        transcript: 'الجو حار ونحتاج نوافير مياه شرب مبردة في الحدائق والأماكن العامة. هذا خدمة مهمة خاصة في الصيف.'
    }
];

// Helper functions
function randomElement<T>(arr: T[]): T {
    return arr[Math.floor(Math.random() * arr.length)];
}

function randomName(): string {
    const isMale = Math.random() > 0.4;
    const firstNames = isMale ? maleFirstNames : femaleFirstNames;
    return `${randomElement(firstNames)} ${randomElement(familyNames)}`;
}

function randomCityData(): { city: string; district: string; neighborhood: string } {
    const cities = Object.keys(citiesAndDistricts);
    const city = randomElement(cities);
    const cityData = citiesAndDistricts[city];
    return {
        city,
        district: randomElement(cityData.districts),
        neighborhood: randomElement(cityData.neighborhoods)
    };
}

function generatePhoneNumber(): string {
    const prefixes = ['50', '53', '54', '55', '56', '57', '58', '59'];
    const prefix = randomElement(prefixes);
    const number = Math.floor(Math.random() * 10000000).toString().padStart(7, '0');
    return `+966${prefix}${number}`;
}

function randomDate(): string {
    const now = Date.now();
    const ninetyDaysAgo = now - (90 * 24 * 60 * 60 * 1000);
    const randomTime = ninetyDaysAgo + Math.random() * (now - ninetyDaysAgo);
    return new Date(randomTime).toISOString();
}

function generateSuggestion() {
    const suggestion = randomElement(developmentSuggestions);
    const location = randomCityData();
    const timestamp = randomDate();

    // Development suggestions are typically Normal or Low urgency
    const urgencies = ['Normal', 'Normal', 'Normal', 'Low', 'Low'];
    const urgency = randomElement(urgencies);

    return {
        full_name: randomName(),
        district: `${location.city} - ${location.district}`,  // Include city name for chart grouping
        neighborhood: location.neighborhood,
        phone_number: generatePhoneNumber(),
        urgent_level: urgency,
        reason_of_call: suggestion.reason,
        summary: suggestion.summary,
        transcript: suggestion.transcript,
        authority: 'Community Engagement Platforms',
        category: 'DEVELOPMENT_SUGGESTIONS',
        created_at: timestamp,
        updated_at: timestamp
    };
}

// Main seed function
async function seedSuggestions() {
    const count = 100; // Number of suggestions to create

    console.log('🌱 Seeding Development Suggestions (اقتراحات التطوير)...\n');
    console.log(`📋 Generating ${count} suggestions...`);

    const suggestions = [];
    for (let i = 0; i < count; i++) {
        suggestions.push(generateSuggestion());
    }

    console.log('💾 Inserting into database...\n');

    // Insert in batches
    const batchSize = 25;
    let inserted = 0;

    for (let i = 0; i < suggestions.length; i += batchSize) {
        const batch = suggestions.slice(i, i + batchSize);

        const { data, error } = await supabase
            .from('calls')
            .insert(batch)
            .select();

        if (error) {
            console.error(`❌ Error inserting batch:`, error.message);
        } else {
            inserted += data?.length || 0;
            process.stdout.write(`\r   Progress: ${inserted}/${suggestions.length} suggestions inserted...`);
        }
    }

    console.log('\n');
    console.log('═'.repeat(50));
    console.log('📈 SEED SUMMARY - Development Suggestions');
    console.log('═'.repeat(50));
    console.log(`✅ Successfully inserted: ${inserted} suggestions`);
    console.log(`📂 Category: DEVELOPMENT_SUGGESTIONS (اقتراحات التطوير)`);
    console.log('═'.repeat(50));
    console.log('\n🎉 Done! Open http://localhost:3001 to see the suggestions.\n');
}

// Run the seed
seedSuggestions().catch(console.error);
