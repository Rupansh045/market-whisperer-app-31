import { supabase } from "@/integrations/supabase/client";

export interface WatchlistItem {
  id: string;
  symbol: string;
  created_at: string;
}

export async function fetchWatchlist(): Promise<WatchlistItem[]> {
  const { data, error } = await supabase
    .from("watchlist")
    .select("id, symbol, created_at")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function addToWatchlist(symbol: string): Promise<void> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error("Not authenticated");
  const { error } = await supabase
    .from("watchlist")
    .insert({ user_id: userData.user.id, symbol: symbol.toUpperCase() });
  if (error) throw error;
}

export async function removeFromWatchlist(id: string): Promise<void> {
  const { error } = await supabase.from("watchlist").delete().eq("id", id);
  if (error) throw error;
}