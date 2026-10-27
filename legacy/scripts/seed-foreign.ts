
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

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Missing Supabase environment variables!');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function seedForeignCalls() {
    console.log('🌍 Seeding Foreign Calls (Newest)...');
    const now = new Date();

    const foreignCalls = [
        {
            full_name: 'Khalid Al-Bahraini',
            district: 'Manama',
            neighborhood: 'Juffair',
            phone_number: '0509876543', // Saudi format for DB constraint
            urgent_level: 'High',
            reason_of_call: 'Emergency reporting for relative',
            summary: 'Caller from Bahrain reporting an emergency for his elderly father living in Khobar.',
            transcript: 'Please help! My father is in Khobar and he is not answering. I am calling from Bahrain.',
            authority: 'Government and Public Service Entities',
            category: 'SECURITY',
            created_at: new Date(now.getTime() + 5000).toISOString(), // 5 seconds in future to ensure top
            updated_at: new Date(now.getTime() + 5000).toISOString()
        },
        {
            full_name: 'Ahmed Al-Kuwaiti',
            district: 'Kuwait City',
            neighborhood: 'Salmiya',
            phone_number: '0501234567',
            urgent_level: 'Normal',
            reason_of_call: 'Inquiry about customs regulations',
            summary: 'Caller asking about new customs regulations for bringing goods from Kuwait.',
            transcript: 'Peace be upon you. I am calling from Kuwait. I want to ask about the taxes on personal electronics.',
            authority: 'Government and Public Service Entities',
            category: 'SERVICES',
            created_at: new Date(now.getTime() + 4000).toISOString(),
            updated_at: new Date(now.getTime() + 4000).toISOString()
        },
        {
            full_name: 'John Smith',
            district: 'Dubai',
            neighborhood: 'Downtown',
            phone_number: '0507654321',
            urgent_level: 'Low',
            reason_of_call: 'Investment opportunities',
            summary: 'Caller from Dubai interested in investing in Eastern Province real estate.',
            transcript: 'Hello, I am calling from Dubai. I see many developments in Dammam. How can I invest?',
            authority: 'Municipalities',
            category: 'MUNICIPALITIES',
            created_at: new Date(now.getTime() + 3000).toISOString(),
            updated_at: new Date(now.getTime() + 3000).toISOString()
        }
    ];

    const { data, error } = await supabase
        .from('calls')
        .insert(foreignCalls)
        .select();

    if (error) {
        console.error('❌ Error inserting foreign calls:', error.message);
    } else {
        console.log(`✅ Successfully inserted ${data?.length} foreign calls.`);
    }
}

seedForeignCalls().catch(console.error);
