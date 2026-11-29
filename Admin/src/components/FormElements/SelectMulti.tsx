"use client";
import React, { useEffect, useRef, useState } from "react";

interface Option {
  value: string;
  label: string;
}

interface SelectMultiProps {
  label: string;
  options: Option[];
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
}

const SelectMulti: React.FC<SelectMultiProps> = ({
  label,
  options,
  values,
  onChange,
  placeholder = "Select options",
}) => {
  const [show, setShow] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);

  const toggleDropdown = () => setShow(!show);

  const handleSelect = (optionValue: string) => {
    if (values.includes(optionValue)) {
      onChange(values.filter((v) => v !== optionValue));
    } else {
      onChange([...values, optionValue]);
    }
  };

  const handleRemove = (optionValue: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(values.filter((v) => v !== optionValue));
  };

  useEffect(() => {
    const clickHandler = ({ target }: MouseEvent) => {
      if (!dropdownRef.current || !triggerRef.current) return;
      if (!show || dropdownRef.current.contains(target as Node) || triggerRef.current.contains(target as Node)) return;
      setShow(false);
    };
    document.addEventListener("click", clickHandler);
    return () => document.removeEventListener("click", clickHandler);
  }, [show]);

  return (
    <div className="relative">
      <label className="mb-3 block text-body-sm font-medium text-dark dark:text-white">
        {label}
      </label>
      <div className="relative z-20">
        <div
          ref={triggerRef}
          onClick={toggleDropdown}
          className="relative flex min-h-[46px] w-full cursor-pointer flex-wrap items-center gap-2 rounded-[7px] border-[1.5px] border-stroke bg-white py-2 pl-3 pr-10 outline-none transition focus:border-primary active:border-primary dark:border-dark-3 dark:bg-dark-2"
        >
          {values.length > 0 ? (
            values.map((val) => {
              const option = options.find((o) => o.value === val);
              return (
                <div
                  key={val}
                  className="flex items-center gap-1.5 rounded-[5px] border border-stroke bg-gray-2 px-2 py-0.5 text-body-sm font-medium dark:border-dark-3 dark:bg-dark"
                >
                  <span>{option?.label || val}</span>
                  <button
                    type="button"
                    onClick={(e) => handleRemove(val, e)}
                    className="text-dark-4 hover:text-red dark:text-dark-6"
                  >
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M1 1L9 9M9 1L1 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  </button>
                </div>
              );
            })
          ) : (
            <span className="text-dark-5 dark:text-dark-6">{placeholder}</span>
          )}
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-dark-4 dark:text-dark-6">
            <svg
              className={`fill-current transition-transform ${show ? "rotate-180" : ""}`}
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M5 7L10 12L15 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </div>

        {show && (
          <div
            ref={dropdownRef}
            className="absolute left-0 top-full z-40 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-stroke bg-white shadow-card dark:border-dark-3 dark:bg-dark-2"
          >
            <div className="flex flex-col">
              {options.map((option) => (
                <div
                  key={option.value}
                  onClick={() => handleSelect(option.value)}
                  className={`flex cursor-pointer items-center justify-between px-4 py-2 hover:bg-primary/5 ${
                    values.includes(option.value) ? "bg-primary/10 text-primary" : "text-dark dark:text-white"
                  }`}
                >
                  <span>{option.label}</span>
                  {values.includes(option.value) && (
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M2.5 7L5.5 10L11.5 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SelectMulti;
