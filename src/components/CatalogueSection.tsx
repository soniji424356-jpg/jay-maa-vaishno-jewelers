import { useMemo } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import type { Category, Product } from '../types.ts';
import { JewelImage } from './JewelImage.tsx';

export type CatalogueViewFilter = 'all' | 'featured' | 'latest';

interface CatalogueSectionProps {
  categories: Category[];
  products: Product[];
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  viewFilter: CatalogueViewFilter;
  onViewFilterChange: (filter: CatalogueViewFilter) => void;
  onOpenProduct: (product: Product) => void;
}

export function CatalogueSection({
  categories,
  products,
  selectedCategoryId,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  viewFilter,
  onViewFilterChange,
  onOpenProduct,
}: CatalogueSectionProps) {
  const categoryNameMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      if (selectedCategoryId !== 'all' && product.categoryId !== selectedCategoryId) {
        return false;
      }
      if (viewFilter === 'featured' && !product.isFeatured) {
        return false;
      }
      if (viewFilter === 'latest' && !product.isLatest) {
        return false;
      }
      if (!q) return true;
      const catName = (categoryNameMap.get(product.categoryId) || '').toLowerCase();
      return (
        product.designCode.toLowerCase().includes(q) ||
        product.name.toLowerCase().includes(q) ||
        product.purity.toLowerCase().includes(q) ||
        catName.includes(q)
      );
    });
  }, [products, selectedCategoryId, viewFilter, searchQuery, categoryNameMap]);

  const activeCategoryName =
    selectedCategoryId === 'all'
      ? 'All Collections'
      : categoryNameMap.get(selectedCategoryId) || 'Collection';

  return (
    <section id="catalogue" className="py-14 lg:py-20 border-b border-white/10 bg-[#0B0B0E]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading & View Segmented Filter */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#D4AF37] mb-2">
              Curated Showroom Catalogue
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F6F1E7] [text-wrap:balance]">
              {activeCategoryName}
            </h2>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#141419] border border-white/10 self-start md:self-auto">
            {(
              [
                { key: 'all', label: 'All Designs' },
                { key: 'featured', label: 'Featured' },
                { key: 'latest', label: 'Latest Arrivals' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => onViewFilterChange(tab.key)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                  viewFilter === tab.key
                    ? 'bg-[#D4AF37] text-[#08080A] font-semibold'
                    : 'text-[#B5AEA2] hover:text-[#F6F1E7]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Search by Design Code & Category Filter Rail */}
        <div className="space-y-4 mb-10">
          <div className="relative max-w-xl">
            <Search
              className="w-4 h-4 text-[#D4AF37] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search by Design Code (e.g. JMV-NCK-101), purity, or name..."
              aria-label="Search jewellery by design code"
              className="w-full h-12 pl-11 pr-11 rounded-lg bg-[#131318] border border-white/15 text-sm text-[#F6F1E7] placeholder:text-[#7E786D] focus:outline-none focus:border-[#D4AF37] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center rounded-md text-[#A8A092] hover:text-[#F6F1E7] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
            role="tablist"
            aria-label="Filter by jewellery category"
          >
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className={`px-4 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[42px] cursor-pointer border ${
                selectedCategoryId === 'all'
                  ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#F5E6B8]'
                  : 'bg-[#131318] border-white/10 text-[#B5AEA2] hover:border-[#D4AF37]/40 hover:text-[#F6F1E7]'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`px-4 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[42px] cursor-pointer border ${
                  selectedCategoryId === cat.id
                    ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#F5E6B8]'
                    : 'bg-[#131318] border-white/10 text-[#B5AEA2] hover:border-[#D4AF37]/40 hover:text-[#F6F1E7]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Results Grid */}
        {filteredProducts.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#121216] p-12 text-center">
            <p className="font-display text-2xl text-[#F6F1E7] mb-2">No matching jewellery designs</p>
            <p className="text-sm text-[#A8A092] mb-6">
              Try clearing your search code or switching back to all collections.
            </p>
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onSelectCategory('all');
                onViewFilterChange('all');
              }}
              className="px-5 py-2.5 rounded-lg text-xs font-semibold text-[#08080A] gold-gradient-bg cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
            {filteredProducts.map((product) => {
              const categoryName = categoryNameMap.get(product.categoryId) || 'Jewellery';
              return (
                <article
                  key={product.id}
                  onClick={() => onOpenProduct(product)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenProduct(product);
                    }
                  }}
                  tabIndex={0}
                  role="button"
                  aria-label={`View ${product.name}, design code ${product.designCode}`}
                  className="group rounded-xl overflow-hidden border border-white/10 hover:border-[#D4AF37]/60 bg-[#121216] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-[#16161B] overflow-hidden">
                    <JewelImage
                      src={product.imageUrl}
                      alt={`${product.name} (${product.designCode})`}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D0D10]/70 via-transparent to-transparent" />
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[#A8A092] mb-2">
                        <span className="font-mono text-[#E6C665] tracking-wide">
                          {product.designCode}
                        </span>
                        <span className="truncate">{categoryName}</span>
                      </div>

                      <h3 className="font-display text-2xl font-semibold text-[#F6F1E7] leading-snug group-hover:text-[#F5E6B8] transition-colors">
                        {product.name}
                      </h3>
                    </div>

                    <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3 text-xs text-[#C8C0B4]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="truncate">{product.purity}</span>
                        <span aria-hidden="true" className="text-[#D4AF37]">·</span>
                        <span className="font-mono tabular-nums text-[#F6F1E7] shrink-0">
                          {product.weight}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[#D4AF37] font-medium shrink-0">
                        <span>Details</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
