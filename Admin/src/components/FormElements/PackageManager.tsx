import React from 'react';

interface Package {
  weight: string;
  type: string;
  sku: string;
  priceINR: number;
  priceUSD: number;
  stock: number;
  status: boolean;
}

interface PackageManagerProps {
  packages: Package[];
  onChange: (updatedPackages: Package[]) => void;
  productSlug?: string;
}

export default function PackageManager({ packages, onChange, productSlug }: PackageManagerProps) {
  const handleAdd = () => {
    const slugSuffix = productSlug ? productSlug.toUpperCase() : 'PROD';
    const randomNum = Math.floor(100 + Math.random() * 900);
    const newPkg: Package = {
      weight: '100g',
      type: 'Retail',
      sku: `TEA-${slugSuffix}-R-100-${randomNum}`,
      priceINR: 0,
      priceUSD: 0,
      stock: 100,
      status: true
    };
    onChange([...packages, newPkg]);
  };

  const handleRemove = (index: number) => {
    if (packages.length <= 1) {
      alert("At least one package is required.");
      return;
    }
    const updated = packages.filter((_, i) => i !== index);
    onChange(updated);
  };

  const handleChange = (index: number, field: keyof Package, value: any) => {
    const updated = packages.map((pkg, i) => {
      if (i === index) {
        return { ...pkg, [field]: value };
      }
      return pkg;
    });
    onChange(updated);
  };

  const handleMove = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === packages.length - 1) return;

    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    const updated = [...packages];
    const temp = updated[index];
    updated[index] = updated[targetIndex];
    updated[targetIndex] = temp;
    onChange(updated);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center pb-2 border-b border-stroke dark:border-dark-3">
        <h4 className="text-body-sm font-bold text-dark dark:text-white">
          📦 Manually Entered Variants & Pricing (USD / INR)
        </h4>
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex items-center justify-center gap-1.5 rounded bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-opacity-90"
        >
          + Add Variant
        </button>
      </div>

      {packages.length === 0 ? (
        <p className="text-body-sm text-gray-500 italic">No variants defined. Click "Add Variant" to create one.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-body-sm text-dark dark:text-white">
            <thead>
              <tr className="border-b border-stroke dark:border-dark-3 bg-gray-50 dark:bg-dark-3 text-body-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400">
                <th className="py-3 px-2">Weight</th>
                <th className="py-3 px-2">Type</th>
                <th className="py-3 px-2">SKU</th>
                <th className="py-3 px-2">Price INR (₹)</th>
                <th className="py-3 px-2">Price USD ($)</th>
                <th className="py-3 px-2">Stock</th>
                <th className="py-3 px-2 text-center">Status</th>
                <th className="py-3 px-2 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stroke dark:divide-dark-3">
              {packages.map((pkg, index) => (
                <tr key={index} className="hover:bg-gray-50/50 dark:hover:bg-dark-2/50">
                  {/* Weight */}
                  <td className="py-2.5 px-2 min-w-[100px]">
                    <input
                      type="text"
                      value={pkg.weight}
                      onChange={(e) => handleChange(index, 'weight', e.target.value)}
                      required
                      placeholder="e.g. 100g"
                      className="w-full rounded border border-stroke px-2 py-1 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2"
                    />
                  </td>

                  {/* Type */}
                  <td className="py-2.5 px-2 min-w-[110px]">
                    <select
                      value={pkg.type}
                      onChange={(e) => handleChange(index, 'type', e.target.value)}
                      className="w-full rounded border border-stroke px-2 py-1 outline-none dark:border-dark-3 dark:bg-dark-2"
                    >
                      <option value="Retail">Retail</option>
                      <option value="Wholesale">Wholesale</option>
                    </select>
                  </td>

                  {/* SKU */}
                  <td className="py-2.5 px-2 min-w-[140px]">
                    <input
                      type="text"
                      value={pkg.sku}
                      onChange={(e) => handleChange(index, 'sku', e.target.value)}
                      required
                      placeholder="e.g. SKU-123"
                      className="w-full rounded border border-stroke px-2 py-1 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 font-mono text-xs"
                    />
                  </td>

                  {/* Price INR */}
                  <td className="py-2.5 px-2 min-w-[90px]">
                    <input
                      type="number"
                      value={pkg.priceINR}
                      onChange={(e) => handleChange(index, 'priceINR', parseFloat(e.target.value) || 0)}
                      required
                      min={0}
                      placeholder="INR"
                      className="w-full rounded border border-stroke px-2 py-1 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2"
                    />
                  </td>

                  {/* Price USD */}
                  <td className="py-2.5 px-2 min-w-[90px]">
                    <input
                      type="number"
                      value={pkg.priceUSD}
                      onChange={(e) => handleChange(index, 'priceUSD', parseFloat(e.target.value) || 0)}
                      required
                      min={0}
                      step="0.01"
                      placeholder="USD"
                      className="w-full rounded border border-stroke px-2 py-1 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2"
                    />
                  </td>

                  {/* Stock */}
                  <td className="py-2.5 px-2 min-w-[80px]">
                    <input
                      type="number"
                      value={pkg.stock}
                      onChange={(e) => handleChange(index, 'stock', parseInt(e.target.value) || 0)}
                      required
                      min={0}
                      placeholder="Qty"
                      className="w-full rounded border border-stroke px-2 py-1 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2"
                    />
                  </td>

                  {/* Status Toggle */}
                  <td className="py-2.5 px-2 text-center">
                    <input
                      type="checkbox"
                      checked={pkg.status}
                      onChange={(e) => handleChange(index, 'status', e.target.checked)}
                      className="accent-primary w-4 h-4 cursor-pointer"
                    />
                  </td>

                  {/* Actions */}
                  <td className="py-2.5 px-2 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleMove(index, 'up')}
                        disabled={index === 0}
                        title="Move Up"
                        className="p-1 text-gray-500 hover:text-primary disabled:opacity-30 disabled:hover:text-gray-500"
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(index, 'down')}
                        disabled={index === packages.length - 1}
                        title="Move Down"
                        className="p-1 text-gray-500 hover:text-primary disabled:opacity-30 disabled:hover:text-gray-500"
                      >
                        ▼
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemove(index)}
                        title="Delete variant"
                        className="p-1 text-red-500 hover:text-red-700 ml-1"
                      >
                        🗑️
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
