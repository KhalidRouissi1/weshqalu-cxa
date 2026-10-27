/**
 * Seed Script: Randomly assign cities to existing calls
 * This updates the district and city fields in the calls table with random cities
 * that match the cities shown in the charts
 * 
 * Run with: npm run seed:cities
 * Or: npx tsx scripts/seed-cities.ts
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { join } from 'path';

// Load .env file manually (try .env.local first, then .env)
const envFiles = ['.env.local', '.env'];
let envLoaded = false;

for (const envFile of envFiles) {
    try {
        const envPath = join(process.cwd(), envFile);
        const envContent = readFileSync(envPath, 'utf-8');
        for (const line of envContent.split('\n')) {
            const trimmedLine = line.trim();
            if (trimmedLine && !trimmedLine.startsWith('#')) {
                const [key, ...valueParts] = trimmedLine.split('=');
                if (key && valueParts.length > 0) {
                    let value = valueParts.join('=').trim();
                    // Remove quotes if present
                    if ((value.startsWith('"') && value.endsWith('"')) || 
                        (value.startsWith("'") && value.endsWith("'"))) {
                        value = value.slice(1, -1);
                    }
                    process.env[key.trim()] = value;
                }
            }
        }
        envLoaded = true;
        console.log(`✅ Loaded environment from ${envFile}`);
        break;
    } catch (e) {
        // Try next file
        continue;
    }
}

if (!envLoaded) {
    console.warn('⚠️  Could not load .env.local or .env file, using environment variables from system');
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

// Cities that match the charts (Eastern Province cities)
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

// Get random city, district, and neighborhood
function getRandomLocation() {
    const cities = Object.keys(citiesAndDistricts);
    const randomCity = cities[Math.floor(Math.random() * cities.length)];
    const cityData = citiesAndDistricts[randomCity];
    
    const randomDistrict = cityData.districts[Math.floor(Math.random() * cityData.districts.length)];
    const randomNeighborhood = cityData.neighborhoods[Math.floor(Math.random() * cityData.neighborhoods.length)];
    
    // Format: "City - District" (this matches what the charts expect)
    return {
        district: `${randomCity} - ${randomDistrict}`,
        neighborhood: randomNeighborhood
    };
}

async function seedCities() {
    console.log('🔄 Starting city seeding...\n');

    try {
        // Fetch all calls
        console.log('📥 Fetching all calls from database...');
        let allCalls: any[] = [];
        let from = 0;
        const pageSize = 1000;
        let hasMore = true;

        while (hasMore) {
            const { data, error, count } = await supabase
                .from('calls')
                .select('id, district, neighborhood', { count: 'exact' })
                .range(from, from + pageSize - 1);

            if (error) throw error;

            if (data) {
                allCalls = [...allCalls, ...data];
                hasMore = data.length === pageSize && (count === null || allCalls.length < count);
                from += pageSize;
            } else {
                hasMore = false;
            }
        }

        console.log(`✅ Found ${allCalls.length} calls\n`);

        if (allCalls.length === 0) {
            console.log('⚠️  No calls found. Nothing to update.');
            return;
        }

        // Update calls with random cities
        console.log('🔄 Updating calls with random cities...\n');
        let updated = 0;
        let errors = 0;

        // Update in batches of 100
        const batchSize = 100;
        for (let i = 0; i < allCalls.length; i += batchSize) {
            const batch = allCalls.slice(i, i + batchSize);
            
            for (const call of batch) {
                const location = getRandomLocation();
                
                // Extract city name from district (format: "City - District")
                const city = location.district.split(' - ')[0];
                
                // Try to update with city, fallback to without city if column doesn't exist
                let updateData: any = {
                    district: location.district,
                    neighborhood: location.neighborhood
                };
                
                // Only add city if column exists (will be added by SQL script first)
                // If column doesn't exist, this will just update district/neighborhood
                updateData.city = city;
                
                const { error } = await supabase
                    .from('calls')
                    .update(updateData)
                    .eq('id', call.id);

                if (error) {
                    // If city column doesn't exist, try without it
                    if (error.message.includes('city') || error.code === '42703') {
                        const { error: error2 } = await supabase
                            .from('calls')
                            .update({
                                district: location.district,
                                neighborhood: location.neighborhood
                            })
                            .eq('id', call.id);
                        
                        if (error2) {
                            console.error(`❌ Error updating call ${call.id}:`, error2.message);
                            errors++;
                        } else {
                            updated++;
                            if (updated % 50 === 0) {
                                process.stdout.write(`\r✅ Updated ${updated}/${allCalls.length} calls...`);
                            }
                        }
                    } else {
                        console.error(`❌ Error updating call ${call.id}:`, error.message);
                        errors++;
                    }
                } else {
                    updated++;
                    if (updated % 50 === 0) {
                        process.stdout.write(`\r✅ Updated ${updated}/${allCalls.length} calls...`);
                    }
                }
            }
        }

        console.log(`\n\n✅ Seeding complete!`);
        console.log(`   - Updated: ${updated} calls`);
        console.log(`   - Errors: ${errors} calls`);
        console.log(`\n📊 Cities assigned:`);
        
        // Show distribution
        const cityCounts: Record<string, number> = {};
        const { data: updatedCalls } = await supabase
            .from('calls')
            .select('district');
        
        if (updatedCalls) {
            updatedCalls.forEach(call => {
                if (call.district) {
                    const city = call.district.split(' - ')[0];
                    cityCounts[city] = (cityCounts[city] || 0) + 1;
            }
            });
            
            Object.entries(cityCounts)
                .sort((a, b) => b[1] - a[1])
                .forEach(([city, count]) => {
                    console.log(`   - ${city}: ${count} calls`);
                });
        }

    } catch (error: any) {
        console.error('❌ Error seeding cities:', error.message);
        process.exit(1);
    }
}

// Run the seed
seedCities();
