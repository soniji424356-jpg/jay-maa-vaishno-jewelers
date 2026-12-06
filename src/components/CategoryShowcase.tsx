import { ArrowUpRight } from 'lucide-react';
import type { Category, Product } from '../types.ts';
import { JewelImage } from './JewelImage.tsx';

interface CategoryShowcaseProps {
  categories: Category[];
  products: Product[];
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
}

export function CategoryShowcase({
  categories,
  products,
  selectedCategoryId,
  onSelectCategory,
}: CategoryShowcaseProps) {
  const countForCategory = (catId: string) =>
    products.filter((p) => p.categoryId === catId).length;

  return (
    <section id="collections" className="py-14 lg:py-20 border-b border-white/10 bg-[#08080A]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#D4AF37] mb-2">
              Showroom Departments
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F6F1E7] [text-wrap:balance]">
              Explore Our Signature Categories
            </h2>
          </div>
          <p className="text-sm text-[#A8A092] max-w-md">
            Select any department to filter the showroom catalogue by craftsmanship, metal, and occasion.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
          {categories.map((category) => {
            const count = countForCategory(category.id);
            const isSelected = selectedCategoryId === category.id;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => onSelectCategory(category.id)}
                className={`group text-left rounded-xl overflow-hidden border transition-all duration-200 bg-[#111115] hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                  isSelected
                    ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/40'
                    : 'border-white/10 hover:border-[#D4AF37]/50'
                }`}
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-[#16161B]">
                  <JewelImage
                    src={category.coverImage}
                    alt={category.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D0D10] via-transparent to-transparent" />
                </div>
                <div className="p-3.5 sm:p-4 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-semibold text-[#F6F1E7] truncate group-hover:text-[#E6C665] transition-colors">
                      {category.name}
                    </h3>
                    <p className="text-xs text-[#9B9488] tabular-nums mt-0.5">
                      {count} {count === 1 ? 'Design' : 'Designs'}
                    </p>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#D4AF37] opacity-70 group-hover:opacity-100 shrink-0 transition-opacity" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
