-- Habits Table
CREATE TABLE IF NOT EXISTS habits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    goal_days INTEGER NOT NULL DEFAULT 21,
    max_interval INTEGER NOT NULL DEFAULT 3,
    reminder_times JSONB NOT NULL DEFAULT '["09:00", "21:00"]'::jsonb,
    last_log_at TIMESTAMPTZ DEFAULT now(),
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Logs Table
CREATE TABLE IF NOT EXISTS logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    habit_id UUID REFERENCES habits(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    content TEXT,
    learnings TEXT,
    media_urls JSONB DEFAULT '[]'::jsonb, -- Array of storage paths
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Push Subscriptions Table
CREATE TABLE IF NOT EXISTS subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    endpoint TEXT NOT NULL,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(user_id, endpoint)
);

-- Enable RLS
ALTER TABLE habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can manage their own habits" ON habits
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own logs" ON logs
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own subscriptions" ON subscriptions
    FOR ALL USING (auth.uid() = user_id);

-- Function to update last_log_at on habit when a log is created
CREATE OR REPLACE FUNCTION update_habit_last_log_at()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE habits SET last_log_at = NEW.created_at WHERE id = NEW.habit_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_habit_last_log_at
AFTER INSERT ON logs
FOR EACH ROW EXECUTE FUNCTION update_habit_last_log_at();
