import React, { useState, useEffect } from 'react';
import EditProfileField from './EditProfileField';

interface EditGenderFieldProps {
  label: string;
  value: string;
  isEditing: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: (newGender: string) => void;
}

const MAIN_OPTIONS = ['Femenino', 'Masculino', 'Prefiero no decirlo'];

const OTHER_OPTIONS = [
  'No binario',
  'Género fluido',
  'Agénero',
  'Bigénero',
  'Transgénero',
  'Intergénero',
  'Intersex',
];

const EditGenderField: React.FC<EditGenderFieldProps> = ({
  label,
  value,
  isEditing,
  onEdit,
  onCancel,
  onSave,
}) => {
  const [selected, setSelected] = useState(value);
  const [showOthers, setShowOthers] = useState(false);

  useEffect(() => {
    setSelected(value);
    setShowOthers(OTHER_OPTIONS.includes(value));
  }, [value, isEditing]);

  const optionClass = (active: boolean) =>
    `flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
      active
        ? 'border-aurora-terracotta bg-aurora-terracotta/10 text-aurora-navy'
        : 'border-aurora-navy/15 bg-white text-aurora-navy/80 hover:border-aurora-navy/30'
    }`;

  const dot = (active: boolean) => (
    <span
      aria-hidden="true"
      className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border ${
        active ? 'border-aurora-terracotta' : 'border-aurora-navy/30'
      }`}
    >
      {active && <span className="h-2 w-2 rounded-full bg-aurora-terracotta" />}
    </span>
  );

  return (
    <EditProfileField label={label} value={value} isEditing={isEditing} onEdit={onEdit} onCancel={onCancel}>
      <div className="space-y-3">
        <p className="text-xs text-aurora-navy/60">Elegí una opción y tocá “Guardar género”.</p>
        <div role="radiogroup" aria-label="Género" className="space-y-2">
          {MAIN_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={selected === option}
              onClick={() => {
                setSelected(option);
                setShowOthers(false);
              }}
              className={optionClass(selected === option)}
            >
              {dot(selected === option)}
              {option}
            </button>
          ))}
          <button
            type="button"
            aria-expanded={showOthers}
            onClick={() => setShowOthers((current) => !current)}
            className={optionClass(OTHER_OPTIONS.includes(selected))}
          >
            {dot(OTHER_OPTIONS.includes(selected))}
            Otro género
            <span className="ml-auto text-xs text-aurora-navy/50">{showOthers ? 'Ocultar' : 'Ver opciones'}</span>
          </button>
        </div>
        {showOthers && (
          <div className="flex flex-wrap gap-2 rounded-xl bg-aurora-cream p-3" role="radiogroup" aria-label="Otros géneros">
            {OTHER_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={selected === option}
                onClick={() => setSelected(option)}
                className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                  selected === option
                    ? 'border-aurora-terracotta bg-aurora-terracotta text-white'
                    : 'border-aurora-navy/15 bg-white text-aurora-navy/80 hover:border-aurora-navy/30'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => selected && onSave(selected)}
          disabled={!selected || selected === value}
          className="rounded-lg bg-aurora-terracotta px-4 py-2 text-sm font-semibold text-white transition-colors duration-200 hover:bg-aurora-terracottaDark disabled:opacity-50"
        >
          Guardar género
        </button>
      </div>
    </EditProfileField>
  );
};

export default EditGenderField;