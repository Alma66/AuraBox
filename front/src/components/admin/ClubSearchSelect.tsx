import React, { useEffect, useMemo, useRef, useState } from 'react';

interface ClubOption {
  id: number;
  name: string;
}

interface ClubSearchSelectProps {
  id: string;
  label: string;
  clubs: ClubOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const ClubSearchSelect: React.FC<ClubSearchSelectProps> = ({ id, label, clubs, value, onChange, className = '' }) => {
  const selected = clubs.find((club) => String(club.id) === value) ?? null;
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setText(selected ? selected.name : '');
  }, [selected]);

  useEffect(() => {
    if (!open) return undefined;
    const handleClick = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
        setText(selected ? selected.name : '');
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open, selected]);

  const results = useMemo(() => {
    const term = normalize(text.trim());
    const base = selected && term === normalize(selected.name) ? clubs : clubs.filter((club) => normalize(club.name).includes(term));
    return base.slice(0, 50);
  }, [clubs, text, selected]);

  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <div ref={wrapperRef} className={`relative flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-xs font-semibold text-aurora-navy/60">{label}</label>
      <div className="relative">
        <input
          id={id}
          type="text"
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          value={text}
          placeholder="Escribí para buscar un club"
          onFocus={() => {
            setOpen(true);
            if (selected) setText('');
          }}
          onChange={(event) => {
            setText(event.target.value);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setOpen(false);
              setText(selected ? selected.name : '');
            }
          }}
          className="min-h-[44px] w-full rounded-lg border border-aurora-navy/20 bg-white px-3 pr-9 text-sm text-aurora-navy focus:border-aurora-terracotta focus:ring-aurora-terracotta"
        />
        {value && (
          <button
            type="button"
            aria-label="Quitar club seleccionado"
            onClick={() => {
              onChange('');
              setText('');
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full px-1.5 text-aurora-navy/50 hover:text-aurora-navy"
          >
            ✕
          </button>
        )}
      </div>
      {open && (
        <ul
          id={`${id}-list`}
          role="listbox"
          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-aurora-navy/10 bg-white py-1 shadow-aurora"
        >
          <li>
            <button
              type="button"
              role="option"
              aria-selected={!value}
              onClick={() => choose('')}
              className="w-full px-3 py-2 text-left text-sm font-semibold text-aurora-navy hover:bg-aurora-cream"
            >
              Todos los clubes
            </button>
          </li>
          {results.map((club) => (
            <li key={club.id}>
              <button
                type="button"
                role="option"
                aria-selected={String(club.id) === value}
                onClick={() => choose(String(club.id))}
                className="w-full px-3 py-2 text-left text-sm text-aurora-navy hover:bg-aurora-cream"
              >
                {club.name}
              </button>
            </li>
          ))}
          {results.length === 0 && <li className="px-3 py-2 text-sm text-aurora-navy/50">Ningún club coincide.</li>}
        </ul>
      )}
    </div>
  );
};

export default ClubSearchSelect;