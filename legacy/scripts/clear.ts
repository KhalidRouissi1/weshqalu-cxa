/**
 * Clear Database Script
 * Removes all seeded data from the database
 * 
 * Run with: npm run clear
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

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Missing Supabase environment variables');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function clearDatabase() {
    console.log('🗑️ Clearing database...\n');

    // Delete all tasks first (foreign key dependency)
    console.log('Deleting tasks...');
    const { error: taskError } = await supabase.from('tasks').delete().neq('id', 0);
    if (taskError) {
        console.error('Task deletion error:', taskError.message);
    } else {
        console.log('✅ Tasks cleared');
    }

    // Delete all calls
    console.log('Deleting calls...');
    const { error: callError } = await supabase.from('calls').delete().neq('id', 0);
    if (callError) {
        console.error('Call deletion error:', callError.message);
    } else {
        console.log('✅ Calls cleared');
    }

    console.log('\n🎉 Database cleared!');
}

clearDatabase().catch(console.error);
