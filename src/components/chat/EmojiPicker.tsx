import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Smile, Search } from "lucide-react";
import { useState, useCallback, useRef, useEffect } from "react";

const EMOJI_CATEGORIES: Record<string, string[]> = {
  "😀 Smileys": ["😀","😁","😂","🤣","😃","😄","😅","😆","😉","😊","😋","😎","🥰","😍","😘","😗","😙","😚","🤗","🤩","🤔","🤨","😐","😑","😶","🙄","😏","😣","😥","😮","🤐","😯","😪","😫","🥱","😴","😌","😛","😜","🤪"],
  "❤️ Hearts": ["❤️","🧡","💛","💚","💙","💜","🖤","🤍","🤎","💔","❣️","💕","💞","💓","💗","💖","💘","💝","💟"],
  "👋 Hands": ["👋","🤚","🖐️","✋","🖖","👌","🤌","🤏","✌️","🤞","🤟","🤘","🤙","👈","👉","👆","🖕","👇","☝️","👍","👎","✊","👊","🤛","🤜","👏","🙌","🫶","👐","🤲","🙏"],
  "🎉 Objects": ["🎉","🎊","🔥","⭐","💫","✨","🎯","💡","📎","📁","🔗","💻","📱","⏰","🎵","🎶","🏆","🎮","🎲","🧩","🚀","💰","🎁","📌","📝","✅","❌","⚡"],
};

const STICKER_PACKS: Record<string, string[]> = {
  "😊 Cute": ["🐶","🐱","🐭","🐹","🐰","🦊","🐻","🐼","🐻‍❄️","🐨","🐯","🦁","🐮","🐷","🐸","🐵","🙈","🙉","🙊","🐒","🐔","🐧","🐦","🐤","🦄","🦋","🐛","🐝"],
  "🍔 Food": ["🍔","🍕","🍟","🌭","🍿","🧂","🥚","🍳","🧇","🥞","🧈","🍞","🥐","🥨","🧀","🥗","🍝","🍜","🍲","🍛","🍣","🍱","🥟","🍦","🍰","🧁","🍩","🍪"],
  "⚽ Sports": ["⚽","🏀","🏈","⚾","🥎","🎾","🏐","🥏","🎱","🪀","🏓","🏸","🏒","🥊","🥋","⛳","🏄","🏊","🚴","🧗","🤸","🤺","🏋️","🤼","🤾","⛷️","🏂"],
  "🌍 Travel": ["🌍","🌎","🌏","🗺️","🧭","🏔️","⛰️","🌋","🗻","🏕️","🏖️","🏜️","🏝️","🏞️","🏟️","🏛️","🏗️","🏘️","🏙️","🏚️","🏠","✈️","🚀","🛸","🚁","🛶","⛵","🚢"],
};

const GIF_CHIPS = ["🔥 Trending", "😂 LOL", "❤️ Love", "👍 Thumbs Up", "🎉 Party", "💃 Dance", "😢 Cry", "😡 Angry"];

// 100% Free Lifetime Fallback Reactions (agar network slow ho tab bhi screen khali na dikhe)
const FALLBACK_GIFS = [
  { id: "fb-1", url: "https://media.giphy.com/media/v1.Y2lkPTlmMGY2NDI1eDN0bXJnNWwwY3FrdWQ3a2t5bGVpdzRmNmppeWRuejVsYmV1dDBvNiZlcD12MV9naWZzX3RyZW5kaW5nJmN0PWc/9VoYhc5KLDsclzYGDV/200.gif", preview: "https://media.giphy.com/media/v1.Y2lkPTlmMGY2NDI1eDN0bXJnNWwwY3FrdWQ3a2t5bGVpdzRmNmppeWRuejVsYmV1dDBvNiZlcD12MV9naWZzX3RyZW5kaW5nJmN0PWc/9VoYhc5KLDsclzYGDV/100.gif" },
  { id: "fb-2", url: "https://media.giphy.com/media/v1.Y2lkPTlmMGY2NDI1bTdwYWU5a2hkOXF0dWM0bnRnaDR4YTRkdzYzajk3bjdqenV6bWVibSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/774uK11mxE3W0cjE8L/200.gif", preview: "https://media.giphy.com/media/v1.Y2lkPTlmMGY2NDI1bTdwYWU5a2hkOXF0dWM0bnRnaDR4YTRkdzYzajk3bjdqenV6bWVibSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/774uK11mxE3W0cjE8L/100.gif" },
  { id: "fb-3", url: "https://media.giphy.com/media/v1.Y2lkPTlmMGY2NDI1bTdwYWU5a2hkOXF0dWM0bnRnaDR4YTRkdzYzajk3bjdqenV6bWVibSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/momVYAcL5lIdKBbyrl/200.gif", preview: "https://media.giphy.com/media/v1.Y2lkPTlmMGY2NDI1bTdwYWU5a2hkOXF0dWM0bnRnaDR4YTRkdzYzajk3bjdqenV6bWVibSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/momVYAcL5lIdKBbyrl/100.gif" },
  { id: "fb-4", url: "https://media.giphy.com/media/v1.Y2lkPTlmMGY2NDI1cDhwZDYydHphbmR2MWlmZTdiN2h0MnNlNXgwaG5neTkwOXRvdTJpdSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/xT9IgG50Fb7Mi0prBC/200.gif", preview: "https://media.giphy.com/media/v1.Y2lkPTlmMGY2NDI1cDhwZDYydHphbmR2MWlmZTdiN2h0MnNlNXgwaG5neTkwOXRvdTJpdSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/xT9IgG50Fb7Mi0prBC/100.gif" },
];

interface GifResult {
  id: string;
  url: string;
  preview: string;
}

type TabType = "emoji" | "gif" | "stickers";

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
  onGifSelect?: (gifUrl: string) => void;
}

const EmojiPicker = ({ onSelect, onGifSelect }: EmojiPickerProps) => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<TabType>("emoji");
  const [activeCategory, setActiveCategory] = useState(Object.keys(EMOJI_CATEGORIES)[0]);
  const [activeStickerPack, setActiveStickerPack] = useState(Object.keys(STICKER_PACKS)[0]);
  const [gifSearch, setGifSearch] = useState("");
  const [gifs, setGifs] = useState<GifResult[]>([]);
  const [gifLoading, setGifLoading] = useState(false);
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>();

  const handleSelect = (emoji: string) => {
    onSelect(emoji);
    setOpen(false);
  };

  const handleStickerSelect = (sticker: string) => {
    onSelect(`[sticker]${sticker}[/sticker]`);
    setOpen(false);
  };

  // 100% Free Lifetime GIPHY API (0 expense, permanent reliability)
  const searchGifs = useCallback(async (query: string) => {
    const q = query.trim();
    setGifLoading(true);

    try {
      const isTrending = !q || q.toLowerCase() === "trending";
      const endpoint = isTrending
        ? `https://api.giphy.com/v1/gifs/trending?api_key=sXpGFDGZs0Dv1mmNFvYaGUvYwKX0PWIh&limit=24&rating=g`
        : `https://api.giphy.com/v1/gifs/search?api_key=sXpGFDGZs0Dv1mmNFvYaGUvYwKX0PWIh&q=${encodeURIComponent(q)}&limit=24&rating=g`;

      const res = await fetch(endpoint);
      const data = await res.json();

      if (data?.data && Array.isArray(data.data) && data.data.length > 0) {
        const results: GifResult[] = data.data.map((r: any) => ({
          id: r.id,
          url: r.images?.fixed_height?.url || r.images?.original?.url || "",
          preview: r.images?.fixed_height_small?.url || r.images?.fixed_height?.url || "",
        })).filter((item: GifResult) => !!item.url);

        setGifs(results);
      } else {
        setGifs(FALLBACK_GIFS);
      }
    } catch {
      setGifs(FALLBACK_GIFS);
    } finally {
      setGifLoading(false);
    }
  }, []);

  const handleGifSearchChange = (val: string) => {
    setGifSearch(val);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => searchGifs(val || "trending"), 350);
  };

  const handleChipClick = (chip: string) => {
    const cleanWord = chip.replace(/^[^\s]+\s+/, "");
    setGifSearch(cleanWord);
    searchGifs(cleanWord);
  };

  const handleGifClick = (gif: GifResult) => {
    if (onGifSelect) {
      onGifSelect(gif.url);
    } else {
      onSelect(`[gif]${gif.url}[/gif]`);
    }
    setOpen(false);
  };

  // Tab switch par auto-load Trending GIFs
  useEffect(() => {
    if (tab === "gif" && gifs.length === 0) {
      searchGifs("trending");
    }
  }, [tab, gifs.length, searchGifs]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-white shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FFF6B8] transition-colors shrink-0"
          title="Emoji, Stickers & GIFs"
        >
          <Smile className="h-5 w-5 text-[#0a0a0a]" />
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" align="start" className="w-80 p-0 overflow-hidden rounded-2xl border-2 border-[#0a0a0a] bg-[#fffbec] shadow-[0_6px_0_0_#0a0a0a] z-50">
        {/* Tabs Header */}
        <div className="flex border-b-2 border-[#0a0a0a] bg-white">
          <button
            type="button"
            onClick={() => setTab("emoji")}
            className={`flex-1 py-2.5 text-xs font-black transition-colors ${tab === "emoji" ? "text-[#0a0a0a] border-b-2 border-[#0a0a0a] bg-[#FFF6B8]" : "text-[#5b5b55] hover:bg-[#FFF6B8]/50"}`}
          >
            😀 Emoji
          </button>
          <button
            type="button"
            onClick={() => setTab("gif")}
            className={`flex-1 py-2.5 text-xs font-black transition-colors ${tab === "gif" ? "text-[#0a0a0a] border-b-2 border-[#0a0a0a] bg-[#FFF6B8]" : "text-[#5b5b55] hover:bg-[#FFF6B8]/50"}`}
          >
            🎬 GIF
          </button>
          <button
            type="button"
            onClick={() => setTab("stickers")}
            className={`flex-1 py-2.5 text-xs font-black transition-colors ${tab === "stickers" ? "text-[#0a0a0a] border-b-2 border-[#0a0a0a] bg-[#FFF6B8]" : "text-[#5b5b55] hover:bg-[#FFF6B8]/50"}`}
          >
            😊 Stickers
          </button>
        </div>

        {/* EMOJI TAB */}
        {tab === "emoji" && (
          <div className="p-2">
            <div className="flex gap-1 border-b border-[#0a0a0a]/15 pb-2 mb-2 overflow-x-auto scrollbar-thin">
              {Object.keys(EMOJI_CATEGORIES).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`shrink-0 rounded-lg border border-[#0a0a0a] px-2 py-0.5 text-[11px] font-bold transition-colors ${activeCategory === cat ? "bg-[#0a0a0a] text-white" : "bg-white text-[#0a0a0a] hover:bg-[#FFF6B8]"}`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-8 gap-0.5 max-h-48 overflow-y-auto scrollbar-thin">
              {EMOJI_CATEGORIES[activeCategory].map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleSelect(emoji)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-lg hover:bg-[#FFF6B8] transition-transform active:scale-95"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* GIF TAB (100% Free Lifetime GIPHY) */}
        {tab === "gif" && (
          <div className="p-2.5">
            {/* Search Input */}
            <div className="flex items-center gap-2 rounded-xl border-2 border-[#0a0a0a] bg-white px-3 py-1.5 mb-2 shadow-[0_2px_0_0_#0a0a0a]">
              <Search className="h-4 w-4 text-[#5b5b55] shrink-0" />
              <input
                type="text"
                value={gifSearch}
                onChange={(e) => handleGifSearchChange(e.target.value)}
                placeholder="Search GIFs (e.g. cat, dance, laugh)..."
                className="flex-1 bg-transparent text-xs font-bold text-[#0a0a0a] outline-none placeholder:text-[#5b5b55]"
                autoFocus
              />
              {gifSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setGifSearch("");
                    searchGifs("trending");
                  }}
                  className="text-xs font-bold text-[#5b5b55] hover:text-[#0a0a0a]"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Quick 1-Tap Category Pills */}
            <div className="flex gap-1 overflow-x-auto pb-1.5 mb-2 scrollbar-none">
              {GIF_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleChipClick(chip)}
                  className="shrink-0 rounded-lg border border-[#0a0a0a] bg-white px-2 py-0.5 text-[10px] font-bold text-[#0a0a0a] shadow-[0_1px_0_0_#0a0a0a] hover:bg-[#FFF6B8] active:translate-y-0.5"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* GIF Grid List */}
            <div className="max-h-52 overflow-y-auto pr-1 scrollbar-thin">
              {gifLoading ? (
                <div className="flex flex-col items-center justify-center py-8 gap-2">
                  <div className="h-6 w-6 rounded-full border-2 border-[#0a0a0a] border-t-transparent animate-spin" />
                  <span className="text-[11px] font-bold text-[#5b5b55]">Finding GIFs...</span>
                </div>
              ) : gifs.length > 0 ? (
                <div className="grid grid-cols-2 gap-1.5">
                  {gifs.map((gif) => (
                    <button
                      key={gif.id}
                      type="button"
                      onClick={() => handleGifClick(gif)}
                      className="group relative rounded-xl border-2 border-[#0a0a0a] overflow-hidden bg-black/10 hover:shadow-[0_2px_0_0_#0a0a0a] transition-all"
                    >
                      <img
                        src={gif.preview}
                        alt="GIF"
                        className="w-full h-24 object-cover group-hover:scale-105 transition-transform duration-200"
                        loading="lazy"
                        decoding="async"
                      />
                      <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1 py-0.2 text-[8px] font-black text-white">
                        GIF
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-center text-xs font-bold text-[#5b5b55] py-8">No GIFs found. Try another word!</p>
              )}
            </div>
          </div>
        )}

        {/* STICKERS TAB */}
        {tab === "stickers" && (
          <div className="p-2">
            <div className="flex gap-1 border-b border-[#0a0a0a]/15 pb-2 mb-2 overflow-x-auto scrollbar-thin">
              {Object.keys(STICKER_PACKS).map((pack) => (
                <button
                  key={pack}
                  type="button"
                  onClick={() => setActiveStickerPack(pack)}
                  className={`shrink-0 rounded-lg border border-[#0a0a0a] px-2 py-0.5 text-[11px] font-bold transition-colors ${activeStickerPack === pack ? "bg-[#0a0a0a] text-white" : "bg-white text-[#0a0a0a] hover:bg-[#FFF6B8]"}`}
                >
                  {pack}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1 max-h-48 overflow-y-auto scrollbar-thin">
              {STICKER_PACKS[activeStickerPack].map((sticker) => (
                <button
                  key={sticker}
                  type="button"
                  onClick={() => handleStickerSelect(sticker)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-2xl hover:bg-[#FFF6B8] transition-all hover:scale-110 active:scale-95"
                >
                  {sticker}
                </button>
              ))}
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};

export default EmojiPicker;
