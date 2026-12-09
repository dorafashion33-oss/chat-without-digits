import { compressImage } from "@/lib/imageCompress";
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface MomentView {
  viewer_id: string;
  viewed_at: string;
  profile?: { username: string; display_name: string | null; avatar_url: string | null };
}

export interface Moment {
  id: string;
  user_id: string;
  text: string | null;
  image_url: string | null;
  created_at: string;
  expires_at: string;
  profile?: {
    username: string;
    display_name: string | null;
    avatar_url: string | null;
  };
  views?: MomentView[];
  view_count?: number;
}

export function useMoments(currentUserId: string | undefined) {
  const [moments, setMoments] = useState<Moment[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMoments = useCallback(async () => {
    const { data } = await supabase
      .from("moments")
      .select("*")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });

    if (data) {
      const userIds = [...new Set(data.map((m: any) => m.user_id))];
      const momentIds = data.map((m: any) => m.id);

      // Fetch profiles and views in parallel
      const [profilesRes, viewsRes] = await Promise.all([
        supabase.from("profiles").select("user_id, username, display_name, avatar_url").in("user_id", userIds),
        momentIds.length > 0
          ? supabase.from("moment_views").select("moment_id, viewer_id, viewed_at").in("moment_id", momentIds)
          : Promise.resolve({ data: [] }),
      ]);

      const profileMap = new Map(profilesRes.data?.map((p: any) => [p.user_id, p]) || []);

      // Get all viewer profiles
      const viewerIds = [...new Set((viewsRes.data || []).map((v: any) => v.viewer_id))];
      let viewerProfileMap = new Map();
      if (viewerIds.length > 0) {
        const { data: viewerProfiles } = await supabase.from("profiles").select("user_id, username, display_name, avatar_url").in("user_id", viewerIds);
        viewerProfileMap = new Map(viewerProfiles?.map((p: any) => [p.user_id, p]) || []);
      }

      // Group views by moment
      const viewsByMoment = new Map<string, MomentView[]>();
      (viewsRes.data || []).forEach((v: any) => {
        if (!viewsByMoment.has(v.moment_id)) viewsByMoment.set(v.moment_id, []);
        viewsByMoment.get(v.moment_id)!.push({
          viewer_id: v.viewer_id,
          viewed_at: v.viewed_at,
          profile: viewerProfileMap.get(v.viewer_id),
        });
      });

      const enriched = data.map((m: any) => ({
        ...m,
        profile: profileMap.get(m.user_id),
        views: viewsByMoment.get(m.id) || [],
        view_count: (viewsByMoment.get(m.id) || []).length,
      }));
      setMoments(enriched);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchMoments();
    const channel = supabase
      .channel("moments-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "moments" }, () => fetchMoments())
      .on("postgres_changes", { event: "*", schema: "public", table: "moment_views" }, () => fetchMoments())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [fetchMoments]);

  const recordView = useCallback(async (momentId: string, ownerId?: string) => {
    if (!currentUserId) return;
    // Khud ka moment dekhne par view count na badhaye
    if (ownerId && ownerId === currentUserId) return;

    // 1. Optimistic Local Update: Viewer count turant screen par badhao
    setMoments((prev) =>
      prev.map((m) => {
        if (m.id !== momentId) return m;
        const alreadyViewed = (m.views || []).some((v) => v.viewer_id === currentUserId);
        if (alreadyViewed) return m;
        const newView: MomentView = {
          viewer_id: currentUserId,
          viewed_at: new Date().toISOString(),
        };
        const updatedViews = [...(m.views || []), newView];
        return { ...m, views: updatedViews, view_count: updatedViews.length };
      })
    );

    // 2. Cloud DB Upsert
    try {
      await supabase.from("moment_views").upsert(
        { moment_id: momentId, viewer_id: currentUserId },
        { onConflict: "moment_id,viewer_id" }
      );
    } catch (e) {
      console.warn("View record error:", e);
    }
  }, [currentUserId]);

  const postMoment = useCallback(async (text: string, imageFile?: File) => {
    if (!currentUserId) return false;
    let image_url: string | null = null;

        if (imageFile) {
      const isVideo = imageFile.type.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(imageFile.name);
      const maxSize = isVideo ? 25 * 1024 * 1024 : 10 * 1024 * 1024;

      if (imageFile.size > maxSize) {
        toast.error(isVideo ? "Video too large. Max 25MB allowed." : "Image too large. Max 10MB allowed.");
        return false;
      }

      let fileToUpload: File | Blob = imageFile;
      let ext = imageFile.name.split(".").pop() || (isVideo ? "mp4" : "webp");

      if (!isVideo) {
        try {
          fileToUpload = await compressImage(imageFile);
          ext = "webp";
        } catch {
          fileToUpload = imageFile;
        }
      }

      const path = `${currentUserId}/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("moments")
        .upload(path, fileToUpload, { contentType: imageFile.type, cacheControl: "3600", upsert: false });

      if (uploadError) {
        toast.error("Media upload failed: " + uploadError.message);
        return false;
      }
      const { data: urlData } = supabase.storage.from("moments").getPublicUrl(path);
      image_url = isVideo ? `[video]${urlData.publicUrl}[/video]` : urlData.publicUrl;
    }

    const { error } = await supabase.from("moments").insert({
      user_id: currentUserId,
      text: text || null,
      image_url,
    });

    if (error) {
      toast.error("Failed to post moment");
      return false;
    } else {
      toast.success("Moment posted! ✨");
      fetchMoments();
      return true;
    }
  }, [currentUserId, fetchMoments]);

  const deleteMoment = useCallback(async (momentId: string) => {
    await supabase.from("moments").delete().eq("id", momentId);
  }, []);

  return { moments, loading, postMoment, deleteMoment, recordView, refetch: fetchMoments };
}
