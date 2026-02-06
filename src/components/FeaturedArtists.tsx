import { Link } from "react-router-dom";

interface Artist {
  id: string;
  name: string;
  image: string;
  label: string;
}

const artists: Artist[] = [
  {
    id: "1",
    name: "Kettama",
    image: "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400",
    label: "Nü Androids",
  },
  {
    id: "2", 
    name: "Sara Landry",
    image: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=400",
    label: "Brunch Electronik",
  },
  {
    id: "3",
    name: "Black Coffee",
    image: "https://images.unsplash.com/photo-1571266028243-e4733b0f0bb0?w=400",
    label: "Fashion Week",
  },
  {
    id: "4",
    name: "Mind Against",
    image: "https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=400",
    label: "Sunday Love",
  },
  {
    id: "5",
    name: "WhoMadeWho",
    image: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=400",
    label: "The Spotlight",
  },
];

export const FeaturedArtists = () => {
  return (
    <section className="py-12 bg-[#0a0a0a] overflow-hidden">
      <div className="container mx-auto px-4 lg:px-8">
        {/* Horizontal scroll container */}
        <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4">
          {artists.map((artist) => (
            <Link
              key={artist.id}
              to={`/artists/${artist.id}`}
              className="flex-shrink-0 group"
            >
              <div className="relative w-[200px] h-[280px] rounded-2xl overflow-hidden bg-zinc-900">
                <img
                  src={artist.image}
                  alt={artist.name}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                />
                {/* Gradient overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                
                {/* Content */}
                <div className="absolute bottom-0 left-0 right-0 p-4">
                  <p className="text-white font-bold text-[15px] mb-0.5">{artist.name}</p>
                  <p className="text-zinc-400 text-[13px]">{artist.label}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};