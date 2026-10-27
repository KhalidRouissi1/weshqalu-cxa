/**
 * Database Seed Script for Saudi Citizen Support
 * Generates 500 realistic-looking fake calls with Saudi names, cities, and descriptions
 * 
 * Run with: npm run seed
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
    console.error('Make sure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY are set');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// ============ REALISTIC SAUDI DATA ============

// Common Saudi first names (male)
const maleFirstNames = [
    'محمد', 'أحمد', 'عبدالله', 'خالد', 'سعود', 'فهد', 'سلطان', 'عبدالرحمن',
    'ناصر', 'تركي', 'بندر', 'فيصل', 'سعد', 'مشاري', 'ماجد', 'وليد',
    'عمر', 'يوسف', 'إبراهيم', 'علي', 'حمد', 'صالح', 'عبدالعزيز', 'منصور',
    'راشد', 'ثامر', 'نايف', 'طلال', 'مساعد', 'عبدالملك'
];

// Common Saudi first names (female)
const femaleFirstNames = [
    'نورة', 'فاطمة', 'سارة', 'منى', 'أمل', 'هند', 'ريم', 'لمى',
    'دانة', 'لينا', 'مها', 'عبير', 'سلمى', 'هيفاء', 'نوف', 'غادة',
    'أسماء', 'ميرا', 'جواهر', 'العنود', 'مشاعل', 'شيماء', 'رنا', 'وفاء'
];

// Common Saudi family names
const familyNames = [
    'الغامدي', 'القحطاني', 'الدوسري', 'العتيبي', 'الشمري', 'الحربي', 'المطيري',
    'الزهراني', 'السبيعي', 'الشهري', 'العمري', 'الخالدي', 'الحمادي', 'اليامي',
    'الشهراني', 'البلوي', 'الجهني', 'العنزي', 'الرشيدي', 'السلمي',
    'المالكي', 'الأسمري', 'الحازمي', 'البقمي', 'الثبيتي', 'القرني',
    'السهلي', 'الفيفي', 'النعيمي', 'الكثيري', 'الهاجري', 'المري'
];

// Saudi cities with their districts (Eastern Province Only as requested)
const citiesAndDistricts: Record<string, { districts: string[], neighborhoods: string[] }> = {
    'الدمام': {
        districts: ['الفيصلية', 'الخليج', 'الشاطئ الغربي', 'النخيل', 'العزيزية', 'الروضة', 'المريكبات', 'الريان', 'الضباب', 'العدامة', 'البادية'],
        neighborhoods: ['حي الفيصلية', 'حي الخليج الشمالي', 'حي الشاطئ الغربي']
    },
    'الخبر': {
        districts: ['الحزام الذهبي', 'الخزامى', 'الراكة', 'الثقبة', 'العليا', 'الكورنيش', 'اليرموك', 'المدينة الرياضية'],
        neighborhoods: ['حي الحزام الذهبي', 'حي الخزامى', 'حي الراكة الجنوبية']
    },
    'الظهران': {
        districts: ['الدوحة', 'الدانة', 'القصور', 'الجامعة', 'الحرس الوطني', 'أرامكو'],
        neighborhoods: ['حي الدوحة', 'حي الدانة', 'حي القصور']
    },
    'النعيرية': {
        districts: ['الفيصلية', 'المحمدية', 'الزهور', 'الربيع', 'العزيزية'],
        neighborhoods: ['حي الفيصلية', 'حي الزهور']
    },
    'حفر الباطن': {
        districts: ['الربوة', 'الخالدية', 'العزيزية', 'المحمدية', 'البلد', 'الناصرية'],
        neighborhoods: ['حي الربوة', 'حي الخالدية']
    },
    'الاحساء': {
        districts: ['المبرز', 'الهفوف', 'العيون', 'العمران', 'الجفر', 'السليمانية', 'الخالدية'],
        neighborhoods: ['حي المبرز', 'حي الهفوف', 'حي السليمانية']
    },
    'الجبيل': {
        districts: ['الفناتير', 'جلمودة', 'الاندلس', 'البحيرات', 'اللؤلؤ', 'الصناعية'],
        neighborhoods: ['حي الفناتير', 'حي جلمودة']
    },
    'الخفجي': {
        districts: ['الريان', 'الخالدية', 'العزيزية', 'اللؤلؤ', 'السلام'],
        neighborhoods: ['حي الريان', 'حي الخالدية']
    },
    'القطيف': {
        districts: ['تاروت', 'سيهات', 'صفوى', 'عنك', 'الجش', 'القديح', 'المجيدية'],
        neighborhoods: ['حي تاروت', 'حي سيهات', 'حي المجيدية']
    }
};

// Categories and their corresponding data
type Category = 'WATER' | 'ELECTRICITY' | 'SECURITY' | 'MUNICIPALITIES' | 'SERVICES' | 'INFRASTRUCTURE';
type UrgencyLevel = 'Dangerous' | 'High' | 'Normal' | 'Low';

interface CategoryConfig {
    authority: string;
    urgencyWeights: Record<UrgencyLevel, number>;
    complaints: { reason: string; summary: string; transcript: string }[];
}

const categoryConfigs: Record<Category, CategoryConfig> = {
    'WATER': {
        authority: 'Water Utility',
        urgencyWeights: { 'High': 30, 'Normal': 45, 'Low': 20, 'Dangerous': 5 },
        complaints: [
            {
                reason: 'تسرب مياه في الشارع الرئيسي',
                summary: 'بلاغ عن تسرب مياه كبير في الشارع يسبب برك مائية تعيق حركة السير',
                transcript: 'السلام عليكم، أبلغ عن تسرب مياه كبير في الشارع الرئيسي عندنا. المياه تتجمع وتعمل برك كبيرة والسيارات تتأثر. نحتاج صيانة عاجلة لأن الوضع يزداد سوءاً.'
            },
            {
                reason: 'انقطاع المياه منذ يومين',
                summary: 'شكوى من انقطاع المياه المستمر لمدة يومين بدون سابق إنذار',
                transcript: 'مرحبا، المياه منقطعة عندنا من يومين ولا يوجد أي تنبيه. عندنا أطفال ومحتاجين المياه ضروري. متى راح ترجع المياه؟'
            },
            {
                reason: 'ضعف ضغط المياه',
                summary: 'شكوى من ضعف شديد في ضغط المياه يؤثر على الاستخدام اليومي',
                transcript: 'السلام عليكم، عندنا مشكلة في ضغط المياه ضعيف جداً. ما نقدر نستحم أو نغسل الصحون بشكل طبيعي. المشكلة مستمرة من أسبوع.'
            },
            {
                reason: 'مياه ملوثة تخرج من الصنبور',
                summary: 'بلاغ عاجل عن خروج مياه صفراء ملوثة من الصنابير',
                transcript: 'في مشكلة خطيرة! المياه اللي تطلع من الصنبور لونها أصفر وفيها ريحة غريبة. خايفين نستخدمها للشرب أو الطبخ. نحتاج فحص عاجل.'
            },
            {
                reason: 'فاتورة مياه مرتفعة بشكل غير طبيعي',
                summary: 'استفسار عن فاتورة مياه مرتفعة جداً مقارنة بالاستهلاك الفعلي',
                transcript: 'أهلين، وصلتني فاتورة المياه هذا الشهر مبلغ كبير جداً، أكثر من العادة بثلاث مرات. ما غيرنا شي في استهلاكنا. ممكن تراجعون القراءة؟'
            },
            {
                reason: 'كسر في ماسورة المياه الرئيسية',
                summary: 'بلاغ طارئ عن كسر في ماسورة المياه الرئيسية في الحي',
                transcript: 'في كسر كبير في الماسورة الرئيسية بالحي! المياه تتدفق بقوة والشارع غرق. الوضع طارئ ويحتاج تدخل سريع.'
            },
            {
                reason: 'عداد المياه لا يعمل',
                summary: 'شكوى من توقف عداد المياه عن العمل',
                transcript: 'السلام عليكم، العداد عندنا واقف من شهر ما يتحرك. خايف تجيني فواتير تقديرية عالية. متى ممكن ترسلون فني يصلحه؟'
            },
            {
                reason: 'طلب توصيل مياه جديد',
                summary: 'طلب توصيل خدمة المياه لمنزل جديد',
                transcript: 'مساء الخير، بنيت بيت جديد وأحتاج توصيل خدمة المياه. وش الإجراءات والأوراق المطلوبة؟ وكم تاخذ العملية وقت؟'
            },
            {
                reason: 'تسرب في خزان المياه',
                summary: 'بلاغ عن تسرب في خزان المياه العلوي للمبنى',
                transcript: 'عندنا تسرب في خزان المياه العلوي ويأثر على الشقق تحتنا. نحتاج فني يفحص ويحدد المشكلة بسرعة.'
            },
            {
                reason: 'صوت غريب في أنابيب المياه',
                summary: 'شكوى من أصوات طرق غريبة في أنابيب المياه',
                transcript: 'السلام عليكم، في صوت طرق قوي يطلع من أنابيب المياه، خاصة لما نفتح الصنبور. الصوت مزعج جداً وخايفين يكون في مشكلة.'
            }
        ]
    },
    'ELECTRICITY': {
        authority: 'Electricity Utility',
        urgencyWeights: { 'Dangerous': 15, 'High': 35, 'Normal': 40, 'Low': 10 },
        complaints: [
            {
                reason: 'انقطاع الكهرباء المتكرر',
                summary: 'شكوى من انقطاع الكهرباء المتكرر عدة مرات في اليوم',
                transcript: 'السلام عليكم، الكهرباء عندنا تنقطع كذا مرة في اليوم. الأجهزة تتضرر وخاصة الثلاجة. الوضع صار يومي والتعويض محتاجينه.'
            },
            {
                reason: 'ارتفاع في الفاتورة بشكل كبير',
                summary: 'شكوى من ارتفاع غير مبرر في فاتورة الكهرباء',
                transcript: 'مرحبا، فاتورة الكهرباء هذا الشهر وصلت ضعف المعتاد! استهلاكنا نفسه ما تغير. أحتاج أحد يراجع القراءة أو يفحص العداد.'
            },
            {
                reason: 'رائحة حريق من العداد',
                summary: 'بلاغ طارئ عن رائحة احتراق تخرج من عداد الكهرباء',
                transcript: 'في رائحة حريق تطلع من عداد الكهرباء! خايف يشب حريق. نحتاج فني طوارئ الحين. الوضع خطير!'
            },
            {
                reason: 'تذبذب في التيار الكهربائي',
                summary: 'شكوى من تذبذب في الجهد الكهربائي يؤثر على الأجهزة',
                transcript: 'عندنا مشكلة في التيار، الأجهزة تشتغل وتطفي لوحدها. اللمبات ترفرف والثلاجة تصدر أصوات غريبة. المشكلة مستمرة.'
            },
            {
                reason: 'عمود إنارة مائل وخطير',
                summary: 'بلاغ عن عمود إنارة مائل يشكل خطر على المارة',
                transcript: 'السلام عليكم، في عمود إنارة مائل بشكل كبير قريب من الشارع. خايفين يوقع على أحد خاصة الأطفال. يبي له صيانة سريعة.'
            },
            {
                reason: 'سلك كهرباء مكشوف',
                summary: 'بلاغ طارئ عن سلك كهربائي مكشوف في الشارع',
                transcript: 'في سلك كهرباء واقع ومكشوف في الشارع! الوضع خطير جداً خاصة على الأطفال. نحتاج فريق طوارئ الحين!'
            },
            {
                reason: 'عداد الكهرباء متوقف',
                summary: 'شكوى من توقف عداد الكهرباء عن تسجيل القراءات',
                transcript: 'عداد الكهرباء عندي واقف من فترة. رقمه ما يتغير أبداً. أخاف تجيني فواتير تقديرية عالية. أحتاج صيانة للعداد.'
            },
            {
                reason: 'طلب زيادة قدرة العداد',
                summary: 'طلب رفع سعة العداد الكهربائي',
                transcript: 'احتاج أزيد قدرة العداد لأن الأجهزة عندي كثرت والعداد يفصل. وش الإجراءات وكم الرسوم؟'
            },
            {
                reason: 'إضاءة الشارع معطلة',
                summary: 'بلاغ عن تعطل إنارة الشارع',
                transcript: 'السلام عليكم، إنارة الشارع عندنا معطلة من أسبوع. الشارع مظلم وخطير بالليل. نحتاج صيانة.'
            },
            {
                reason: 'شرارة من المقبس الكهربائي',
                summary: 'بلاغ عن خروج شرارات من مقبس الكهرباء في المنزل',
                transcript: 'في شرارات تطلع من المقبس لما نشبك أي جهاز! الوضع خطير وخايف يسبب حريق. محتاج فحص كهربائي عاجل.'
            }
        ]
    },
    'SECURITY': {
        authority: 'Government and Public Service Entities',
        urgencyWeights: { 'Dangerous': 25, 'High': 40, 'Normal': 25, 'Low': 10 },
        complaints: [
            {
                reason: 'أشخاص مشبوهين قرب المنزل',
                summary: 'بلاغ عن تواجد أشخاص مشبوهين يتجولون قرب المنازل',
                transcript: 'السلام عليكم، في أشخاص مشبوهين يتجولون قرب بيتنا من فترة. يجون بالليل ويتفحصون البيوت. نحتاج دورية تمر على المنطقة.'
            },
            {
                reason: 'سرقة سيارة',
                summary: 'بلاغ عن سرقة سيارة من أمام المنزل',
                transcript: 'سيارتي انسرقت الحين من قدام البيت! السيارة لونها أبيض نوعها كامري. الله يخليكم ساعدوني أبلغ الحين.'
            },
            {
                reason: 'إزعاج من الجيران',
                summary: 'شكوى من ضوضاء شديدة ومتكررة من الجيران',
                transcript: 'الجيران عندنا يسوون ضوضاء كل ليلة لوقت متأخر. حاولنا نكلمهم لكن ما فيه فايدة. نحتاج تدخلكم الموضوع أثر على نومنا ودراسة الأطفال.'
            },
            {
                reason: 'مشاجرة في الشارع',
                summary: 'بلاغ طارئ عن مشاجرة عنيفة في الشارع',
                transcript: 'في مشاجرة قدام البيت الحين! ناس يتضاربون وخايف تتطور. احتاج دورية تجي بسرعة!'
            },
            {
                reason: 'سيارة متروكة مشبوهة',
                summary: 'بلاغ عن سيارة متروكة منذ فترة طويلة بشكل مريب',
                transcript: 'السلام عليكم، في سيارة متروكة في الشارع عندنا من أسبوعين. ما حد جاها ومغبرة. خايفين تكون مسروقة أو فيها شي.'
            },
            {
                reason: 'تجمع مشبوه في مبنى مهجور',
                summary: 'بلاغ عن تجمعات غريبة في مبنى مهجور',
                transcript: 'في مبنى مهجور قريب منا تتجمع فيه ناس غريبة بالليل. نسمع أصوات ونشوف سيارات تجي وتروح. الوضع مريب.'
            },
            {
                reason: 'حالة طوارئ طبية',
                summary: 'طلب مساعدة طبية طارئة',
                transcript: 'عندي حالة طوارئ! أبوي سقط وما يقدر يتحرك. أحتاج إسعاف الحين! العنوان...'
            },
            {
                reason: 'بلاغ عن حريق',
                summary: 'بلاغ طارئ عن حريق',
                transcript: 'في حريق في المبنى المجاور! الدخان يطلع والنار تنتشر. أرسلوا الدفاع المدني الحين!'
            },
            {
                reason: 'سيارات تفحط في الحي',
                summary: 'شكوى من سيارات تفحط وتسبب إزعاج وخطر',
                transcript: 'السلام عليكم، في شباب يفحطون بالحي كل ليلة. الموضوع خطير على الأطفال والمشاة. نحتاج دوريات ترصدهم.'
            },
            {
                reason: 'فقدان شخص',
                summary: 'بلاغ عن فقدان شخص مسن',
                transcript: 'جدي طلع من البيت قبل ساعتين وما رجع. عمره ٧٥ سنة ويعاني من الزهايمر. مانعرف وين راح! ساعدونا نلقاه.'
            }
        ]
    },
    'MUNICIPALITIES': {
        authority: 'Municipalities',
        urgencyWeights: { 'Normal': 50, 'Low': 30, 'High': 15, 'Dangerous': 5 },
        complaints: [
            {
                reason: 'حفرة كبيرة في الشارع',
                summary: 'بلاغ عن حفرة عميقة في الشارع تسبب خطر على السيارات',
                transcript: 'السلام عليكم، في حفرة كبيرة وعميقة في الشارع عندنا. سيارتي تضررت منها. لازم تنردم قبل لا تصير حوادث.'
            },
            {
                reason: 'تراكم النفايات',
                summary: 'شكوى من تراكم النفايات وعدم رفعها من الحي',
                transcript: 'النفايات متراكمة في الحي من أسبوع! الريحة صارت مزعجة والحشرات كثرت. ما مر علينا أحد يرفع النفايات.'
            },
            {
                reason: 'أشجار متهالكة تهدد السلامة',
                summary: 'بلاغ عن أشجار ميتة قد تسقط وتسبب ضرر',
                transcript: 'في شجرة كبيرة قريبة من الشارع ميتة وفروعها تطيح. خايفين توقع على سيارة أو شخص. تحتاج إزالة.'
            },
            {
                reason: 'الحديقة العامة مهملة',
                summary: 'شكوى من إهمال الحديقة العامة في الحي',
                transcript: 'الحديقة العامة في حينا صارت مهملة جداً. الأعشاب طايلة والألعاب مكسورة. الأطفال ما يقدرون يلعبون فيها.'
            },
            {
                reason: 'غطاء بالوعة مفقود',
                summary: 'بلاغ عن غطاء بالوعة مفقود يشكل خطر',
                transcript: 'السلام عليكم، في بالوعة مفتوحة بدون غطاء في الشارع. الوضع خطير خاصة بالليل وعلى الأطفال. نحتاج غطاء بسرعة.'
            },
            {
                reason: 'رصيف متكسر',
                summary: 'شكوى من تكسر الرصيف وخطورته على المشاة',
                transcript: 'الرصيف في شارعنا متكسر وخطير. كبار السن يتعثرون فيه. يحتاج صيانة أو إعادة رصف.'
            },
            {
                reason: 'مياه مجاري في الشارع',
                summary: 'بلاغ عن طفح مياه المجاري في الشارع',
                transcript: 'مياه المجاري طافحة في الشارع والريحة لا تطاق! الوضع صحي خطير ولازم يتصلح الحين.'
            },
            {
                reason: 'لوحة شارع مفقودة',
                summary: 'بلاغ عن فقدان لوحة اسم الشارع',
                transcript: 'لوحة اسم الشارع عندنا مفقودة. الناس والتوصيل يضيعون علينا. نحتاج لوحة جديدة.'
            },
            {
                reason: 'محل مخالف يسد الرصيف',
                summary: 'شكوى من محل تجاري يضع بضائعه على الرصيف',
                transcript: 'في محل يحط بضاعته على الرصيف ويسده. المشاة لازم ينزلون للشارع. هذا مخالف وخطير.'
            },
            {
                reason: 'بناء عشوائي مخالف',
                summary: 'بلاغ عن بناء عشوائي بدون ترخيص',
                transcript: 'السلام عليكم، في بناء عشوائي بدون ترخيص في الحي. البناء مستمر ليل نهار ومسبب إزعاج. نحتاج تفتيش.'
            }
        ]
    },
    'SERVICES': {
        authority: 'Government and Public Service Entities',
        urgencyWeights: { 'Normal': 45, 'Low': 40, 'High': 10, 'Dangerous': 5 },
        complaints: [
            {
                reason: 'استفسار عن تجديد الهوية',
                summary: 'استفسار عن إجراءات ومتطلبات تجديد بطاقة الهوية الوطنية',
                transcript: 'السلام عليكم، أبي أجدد الهوية الوطنية. وش المستندات المطلوبة وهل لازم أحجز موعد؟'
            },
            {
                reason: 'تأخر في إصدار جواز السفر',
                summary: 'شكوى من تأخر إصدار جواز السفر عن الموعد المحدد',
                transcript: 'قدمت على جواز سفر من شهر وللحين ما وصل. أنا محتاجه ضروري لأن عندي سفر. متى يجهز؟'
            },
            {
                reason: 'مشكلة في البوابة الإلكترونية',
                summary: 'شكوى من عدم القدرة على الدخول للبوابة الإلكترونية',
                transcript: 'ما أقدر أدخل حسابي في البوابة الإلكترونية! الموقع يعطي خطأ كل ما أحاول. أحتاج مساعدة.'
            },
            {
                reason: 'طلب شهادة ميلاد',
                summary: 'استفسار عن إجراءات استخراج شهادة ميلاد',
                transcript: 'أحتاج أطلع شهادة ميلاد لمولودي الجديد. وش الإجراءات والأوراق المطلوبة؟ وين أروح؟'
            },
            {
                reason: 'تحديث العنوان الوطني',
                summary: 'طلب مساعدة في تحديث العنوان الوطني',
                transcript: 'نقلت لبيت جديد وأحتاج أحدث العنوان الوطني. هل أقدر أسويها أونلاين أو لازم أحضر؟'
            },
            {
                reason: 'استفسار عن دعم حساب المواطن',
                summary: 'استفسار عن أهلية الحصول على دعم حساب المواطن',
                transcript: 'السلام عليكم، أبي أعرف هل أنا مؤهل لدعم حساب المواطن؟ وكيف أقدم على البرنامج؟'
            },
            {
                reason: 'مشكلة في نظام أبشر',
                summary: 'شكوى من خلل في خدمات أبشر',
                transcript: 'نظام أبشر فيه مشكلة! كل ما أحاول أنهي معاملة يعطيني خطأ في السيستم. المشكلة مستمرة من يومين.'
            },
            {
                reason: 'طلب إصلاح خطأ في البيانات',
                summary: 'طلب تصحيح خطأ في البيانات الشخصية',
                transcript: 'في خطأ في اسمي في السجلات الرسمية. الاسم مكتوب غلط وأحتاج أصححه. ايش الإجراء؟'
            },
            {
                reason: 'استفسار عن رخصة القيادة',
                summary: 'استفسار عن تجديد رخصة القيادة',
                transcript: 'رخصة قيادتي قربت تنتهي. كيف أجددها؟ وهل أحتاج كشف طبي جديد؟'
            },
            {
                reason: 'طلب شهادة خلو سوابق',
                summary: 'استفسار عن إجراءات إصدار شهادة خلو سوابق',
                transcript: 'أحتاج شهادة خلو سوابق لوظيفة جديدة. من وين أطلبها وكم تاخذ وقت؟'
            }
        ]
    },
    'INFRASTRUCTURE': {
        authority: 'Municipalities',
        urgencyWeights: { 'Normal': 40, 'High': 30, 'Low': 20, 'Dangerous': 10 },
        complaints: [
            {
                reason: 'جسر متصدع',
                summary: 'بلاغ عن تصدعات في جسر المشاة',
                transcript: 'جسر المشاة في الحي فيه تصدعات واضحة وخايفين ما يكون آمن. يحتاج فحص وصيانة عاجلة.'
            },
            {
                reason: 'إشارة مرور معطلة',
                summary: 'بلاغ عن تعطل إشارة المرور',
                transcript: 'السلام عليكم، الإشارة الضوئية عندنا معطلة ويصير فوضى وحوادث. نحتاج إصلاح عاجل.'
            },
            {
                reason: 'مشروع بناء متوقف',
                summary: 'شكوى من مشروع بناء حكومي متوقف منذ سنة',
                transcript: 'في مشروع حكومي متوقف في منطقتنا من سنة. الموقع مهمل وصار مكرهة صحية. متى راح يكمل؟'
            },
            {
                reason: 'نفق غير آمن',
                summary: 'بلاغ عن نفق مشاة غير مضاء وغير آمن',
                transcript: 'نفق المشاة مظلم تماماً وغير آمن. في روائح كريهة ومخيف بالليل. يحتاج صيانة وإضاءة.'
            },
            {
                reason: 'طريق سريع متهالك',
                summary: 'شكوى من سوء حالة الطريق السريع',
                transcript: 'الطريق السريع في منطقتنا حالته سيئة جداً. حفر كثيرة وخطر على السيارات. يحتاج إعادة سفلتة.'
            },
            {
                reason: 'سور مدرسة متهالك',
                summary: 'بلاغ عن سور مدرسة يحتاج صيانة عاجلة',
                transcript: 'السلام عليكم، سور المدرسة الابتدائية في حينا متهالك وخايفين يوقع على الطلاب. يحتاج صيانة.'
            },
            {
                reason: 'عدم وجود ممرات للمعاقين',
                summary: 'شكوى من عدم توفر ممرات لذوي الاحتياجات الخاصة',
                transcript: 'المباني الحكومية عندنا ما فيها ممرات لذوي الاحتياجات الخاصة. والدي معاق ويعاني كل مرة.'
            },
            {
                reason: 'حدائق عامة تحتاج تطوير',
                summary: 'اقتراح لتطوير الحدائق العامة في المنطقة',
                transcript: 'الحدائق العامة في منطقتنا قديمة وتحتاج تطوير. الألعاب قديمة والمرافق ضعيفة. نقترح مشروع تطوير شامل.'
            },
            {
                reason: 'مواقف سيارات غير كافية',
                summary: 'شكوى من قلة مواقف السيارات في المنطقة التجارية',
                transcript: 'المنطقة التجارية ما فيها مواقف كافية. الناس تركن عشوائي ويسبب زحمة. نحتاج موقف متعدد الأدوار.'
            },
            {
                reason: 'ملعب الحي يحتاج صيانة',
                summary: 'بلاغ عن سوء حالة ملعب الحي',
                transcript: 'ملعب الحي حالته سيئة. الأرضية مكسورة والأهداف صدية. الشباب يحتاجون مكان آمن يمارسون الرياضة.'
            }
        ]
    }
};

// Helper functions
function randomElement<T>(arr: T[]): T {
    return arr[Math.floor(Math.random() * arr.length)];
}

function randomName(): string {
    const isMale = Math.random() > 0.4; // 60% male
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

function weightedRandomUrgency(weights: Record<UrgencyLevel, number>): UrgencyLevel {
    const total = Object.values(weights).reduce((a, b) => a + b, 0);
    let random = Math.random() * total;
    for (const [level, weight] of Object.entries(weights) as [UrgencyLevel, number][]) {
        random -= weight;
        if (random <= 0) return level;
    }
    return 'Normal';
}

function randomDate(): string {
    // Random date in the last 90 days
    const now = Date.now();
    const ninetyDaysAgo = now - (90 * 24 * 60 * 60 * 1000);
    const randomTime = ninetyDaysAgo + Math.random() * (now - ninetyDaysAgo);
    return new Date(randomTime).toISOString();
}

function generateCall(category: Category) {
    const config = categoryConfigs[category];
    const complaint = randomElement(config.complaints);
    const location = randomCityData();
    const urgency = weightedRandomUrgency(config.urgencyWeights);
    const timestamp = randomDate();

    return {
        full_name: randomName(),
        district: `${location.city} - ${location.district}`,  // Include city name for chart grouping
        neighborhood: location.neighborhood,
        phone_number: generatePhoneNumber(),
        urgent_level: urgency,
        reason_of_call: complaint.reason,
        summary: complaint.summary,
        transcript: complaint.transcript,
        authority: config.authority,
        category: category,
        created_at: timestamp,
        updated_at: timestamp
    };
}

// Main seed function
async function seedDatabase() {
    console.log('🌱 Starting database seed...\n');

    const categories: Category[] = ['WATER', 'ELECTRICITY', 'SECURITY', 'MUNICIPALITIES', 'SERVICES', 'INFRASTRUCTURE'];

    // Distribution of calls per category (total = 500)
    const distribution: Record<Category, number> = {
        'WATER': 90,
        'ELECTRICITY': 90,
        'SECURITY': 80,
        'MUNICIPALITIES': 100,
        'SERVICES': 70,
        'INFRASTRUCTURE': 70
    };

    const allCalls: ReturnType<typeof generateCall>[] = [];

    // Generate calls for each category
    for (const category of categories) {
        const count = distribution[category];
        console.log(`📋 Generating ${count} ${category} calls...`);

        for (let i = 0; i < count; i++) {
            allCalls.push(generateCall(category));
        }
    }

    // Add "Fake Other Countries" / International calls (Newest timestamp to verify sorting)
    console.log('🌍 Generating International/Other calls...');
    const now = new Date();

    // 1. Kuwait Call (1 minute ago)
    allCalls.push({
        full_name: 'Ahmed Al-Kuwaiti',
        district: 'Kuwait City',
        neighborhood: 'Salmiya',
        phone_number: '0501234567', // Using Saudi format to pass DB validation (Roaming)
        urgent_level: 'Normal',
        reason_of_call: 'Inquiry about customs regulations',
        summary: 'Caller asking about new customs regulations for bringing goods from Kuwait.',
        transcript: 'Peace be upon you. I am calling from Kuwait. I want to ask about the taxes on personal electronics.',
        authority: 'Government and Public Service Entities',
        category: 'SERVICES',
        created_at: new Date(now.getTime() - 60000).toISOString(),
        updated_at: new Date(now.getTime() - 60000).toISOString()
    });

    // 2. Dubai Call (2 minutes ago)
    allCalls.push({
        full_name: 'John Smith',
        district: 'Dubai',
        neighborhood: 'Downtown',
        phone_number: '0507654321', // Using Saudi format to pass DB validation (Roaming)
        urgent_level: 'Low',
        reason_of_call: 'Investment opportunities',
        summary: 'Caller from Dubai interested in investing in Eastern Province real estate.',
        transcript: 'Hello, I am calling from Dubai. I see many developments in Dammam. How can I invest?',
        authority: 'Municipalities',
        category: 'MUNICIPALITIES',
        created_at: new Date(now.getTime() - 120000).toISOString(),
        updated_at: new Date(now.getTime() - 120000).toISOString()
    });

    // 3. Bahrain Call (Just now)
    allCalls.push({
        full_name: 'Khalid Al-Bahraini',
        district: 'Manama',
        neighborhood: 'Juffair',
        phone_number: '0509876543', // Using Saudi format to pass DB validation (Roaming)
        urgent_level: 'High',
        reason_of_call: 'Emergency reporting for relative',
        summary: 'Caller from Bahrain reporting an emergency for his elderly father living in Khobar.',
        transcript: 'Please help! My father is in Khobar and he is not answering. I am calling from Bahrain.',
        authority: 'Government and Public Service Entities', // Fixed: 'Security' was invalid mapped authority
        category: 'SECURITY',
        created_at: now.toISOString(), // NOW
        updated_at: now.toISOString()
    });

    // Shuffle the calls for realistic insertion orders (database ID will be random relative to time)
    for (let i = allCalls.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [allCalls[i], allCalls[j]] = [allCalls[j], allCalls[i]];
    }

    console.log(`\n📊 Total calls generated: ${allCalls.length}`);
    console.log('💾 Inserting into database...\n');

    // Insert in batches of 50 for better performance
    const batchSize = 50;
    let inserted = 0;
    let errors = 0;

    for (let i = 0; i < allCalls.length; i += batchSize) {
        const batch = allCalls.slice(i, i + batchSize);

        const { data, error } = await supabase
            .from('calls')
            .insert(batch)
            .select();

        if (error) {
            console.error(`❌ Error inserting batch ${i / batchSize + 1}:`, error.message);
            errors += batch.length;
        } else {
            inserted += data?.length || 0;
            process.stdout.write(`\r   Progress: ${inserted}/${allCalls.length} calls inserted...`);
        }
    }

    console.log('\n');

    // Print summary
    console.log('═'.repeat(50));
    console.log('📈 SEED SUMMARY');
    console.log('═'.repeat(50));
    console.log(`✅ Successfully inserted: ${inserted} calls`);
    if (errors > 0) {
        console.log(`❌ Failed: ${errors} calls`);
    }
    console.log('\n📊 Distribution:');
    for (const category of categories) {
        console.log(`   ${category}: ${distribution[category]} calls`);
    }
    console.log('═'.repeat(50));
    console.log('\n🎉 Database seeding complete!');
    console.log('Open http://localhost:3001 to see the seeded data.\n');
}

// Run the seed
seedDatabase().catch(console.error);
