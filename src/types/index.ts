export interface Habit {
  id: string;
  user_id: string;
  name: string;
  goal_days: number;
  max_interval: number;
  reminder_times: string[];
  last_log_at: string;
  created_at: string;
  logs_count?: number;
}

export interface Log {
  id: string;
  habit_id: string;
  user_id: string;
  content: string;
  learnings: string;
  media_urls: string[];
  created_at: string;
}

export interface PushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}
