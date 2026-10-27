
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
    console.log('✅ Loaded .env file');
} catch (e) {
    console.error('❌ Could not load .env file');
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Missing Supabase environment variables');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function debugCalls() {
    console.log('🔍 Testing DB Connection and Query...');

    // Test simple count
    const { count, error: countError } = await supabase.from('calls').select('*', { count: 'exact', head: true });

    if (countError) {
        console.error('❌ Connection Failed:', countError);
        return;
    }

    console.log(`✅ Connection Successful. Total Calls in DB: ${count}`);

    if (count === 0) {
        console.log('⚠️ Database is empty. Use "npm run seed" to populate it.');
        return;
    }

    // Test specific query from filtering logic
    console.log('🔍 Testing Filtering Logic...');

    // Simulate default admin view query
    // filters: { page: 1, limit: 10, authority: 'All', category: 'All', urgency: 'All', search: '' }

    let query = supabase.from('calls').select('*', { count: 'exact' }).order('created_at', { ascending: false });

    // Apply pagination range (page 1, limit 10 -> range 0, 9)
    query = query.range(0, 9);

    const { data, error, count: queryCount } = await query;

    if (error) {
        console.error('❌ Query Failed:', error);
    } else {
        console.log(`✅ Query Successful.`);
        console.log(`   Returned: ${data?.length} rows`);
        console.log(`   Query Count: ${queryCount}`);
        if (data && data.length > 0) {
            console.log('   Sample row ID:', data[0].id);
        } else {
            console.log('⚠️ Query returned 0 rows despite DB having data. Check RLS policies or range logic.');
        }
    }
}

debugCalls().catch(console.error);
