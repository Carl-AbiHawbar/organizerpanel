import { useState, useEffect, useRef } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";

interface FullScreenSearchProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FullScreenSearch = ({ isOpen, onClose }: FullScreenSearchProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { t } = useLanguage();

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/events?search=${encodeURIComponent(searchQuery.trim())}`);
      onClose();
      setSearchQuery("");
    }
  };

  if (!isOpen) return null;

  const categories = [
    { key: "concerts", label: t("category.concerts") },
    { key: "nightlife", label: t("category.nightlife") },
    { key: "workshops", label: t("category.workshops") },
    { key: "sports", label: t("category.sports") },
    { key: "comedy", label: t("category.comedy") },
  ];

  return (
    <div className="fixed inset-0 z-[100] bg-background/95 backdrop-blur-lg animate-in fade-in duration-200">
      <div className="container mx-auto px-4 h-full flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between py-4 border-b border-border">
          <span className="text-lg font-heading">{t("nav.search").split(",")[0]}</span>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted rounded-full transition-colors"
            aria-label="Close search"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Search Form */}
        <div className="flex-1 flex flex-col items-center justify-center -mt-20">
          <form onSubmit={handleSearch} className="w-full max-w-2xl space-y-6">
            <div className="relative">
              <Search className="absolute left-6 top-1/2 -translate-y-1/2 h-6 w-6 text-muted-foreground" />
              <Input
                ref={inputRef}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("nav.search")}
                className="pl-16 pr-6 h-16 text-xl bg-muted/50 border-0 rounded-2xl focus-visible:ring-primary"
              />
            </div>
            <Button
              type="submit"
              size="lg"
              className="w-full h-14 text-lg bg-primary hover:bg-primary/90 rounded-xl"
            >
              {t("nav.events")}
            </Button>
          </form>

          {/* Quick Links */}
          <div className="mt-12 text-center">
            <p className="text-muted-foreground mb-4">{t("category.all")}</p>
            <div className="flex flex-wrap gap-2 justify-center">
              {categories.map((cat) => (
                <button
                  key={cat.key}
                  onClick={() => {
                    navigate(`/events?category=${encodeURIComponent(cat.key)}`);
                    onClose();
                  }}
                  className="px-4 py-2 bg-muted hover:bg-muted/80 rounded-full text-sm transition-colors"
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
