-- Add city column to calls table
ALTER TABLE calls ADD COLUMN IF NOT EXISTS city VARCHAR(255);

-- Populate city from district field (extract city name before " - ")
UPDATE calls 
SET city = SPLIT_PART(district, ' - ', 1)
WHERE district IS NOT NULL AND district != '';

-- For records where district doesn't have " - ", use the whole district as city
UPDATE calls 
SET city = district
WHERE (city IS NULL OR city = '') AND district IS NOT NULL AND district != '';

-- Create index for faster city queries
CREATE INDEX IF NOT EXISTS idx_calls_city ON calls(city);
