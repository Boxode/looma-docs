import React from 'react';

interface ColorPickerDropdownProps {
  currentColor: string;
  onSelectColor: (color: string) => void;
  onClose: () => void;
  title: string;
  allowTransparent?: boolean;
}

const standardColors = [
  '#c00000', // Rojo oscuro
  '#ff0000', // Rojo
  '#ffc000', // Naranja/Amarillo
  '#ffff00', // Amarillo
  '#92d050', // Verde claro
  '#00b050', // Verde
  '#00b0f0', // Azul cielo
  '#0070c0', // Azul
  '#002060', // Azul marino
  '#7030a0', // Morado
];

const themePalette = [
  ['#ffffff', '#000000', '#eeece1', '#1f497d', '#4f81bd', '#c0504d', '#9bbb59', '#8064a2', '#4bacc6', '#f79646'],
  ['#f2f2f2', '#7f7f7f', '#ddd9c3', '#c6d9f0', '#dbe5f1', '#f2dcdb', '#ebf1dd', '#e5e0ec', '#dbeef3', '#fdeada'],
  ['#d8d8d8', '#595959', '#c4bd97', '#8db3e2', '#b8cce4', '#e5b9b7', '#d7e3bc', '#ccc1d9', '#b7dde8', '#fbd5b5'],
  ['#bfbfbf', '#3f3f3f', '#938953', '#548dd4', '#95b3d7', '#d99694', '#c3d69b', '#b2a2c7', '#92cddc', '#fac08f'],
  ['#a5a5a5', '#262626', '#494429', '#17365d', '#366092', '#953734', '#76933c', '#5f497a', '#31859b', '#e36c09'],
  ['#7f7f7f', '#0c0c0c', '#1d1b10', '#0f243e', '#244062', '#632423', '#4f6228', '#3f3151', '#205867', '#974806'],
];

export const ColorPickerDropdown: React.FC<ColorPickerDropdownProps> = ({
  onSelectColor,
  onClose,
  title,
  allowTransparent = false,
}) => {
  return (
    <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-xl rounded p-2.5 z-50 select-none w-56 text-xs">
      <div className="font-semibold text-neutral-700 mb-2">{title}</div>

      {allowTransparent && (
        <button
          onClick={() => {
            onSelectColor('transparent');
            onClose();
          }}
          className="w-full text-left px-2 py-1 mb-2 hover:bg-neutral-100 rounded text-neutral-700 flex items-center space-x-2 border border-dashed border-neutral-300"
        >
          <span className="w-3.5 h-3.5 border border-red-500 relative flex items-center justify-center">
            <span className="w-full h-0.5 bg-red-500 transform rotate-45" />
          </span>
          <span>Sin color</span>
        </button>
      )}

      {/* Colores del tema */}
      <div className="text-[11px] font-medium text-neutral-500 mb-1">Colores del tema</div>
      <div className="grid grid-cols-10 gap-1 mb-3">
        {themePalette.map((row) =>
          row.map((color) => (
            <button
              key={color}
              style={{ backgroundColor: color }}
              onClick={() => {
                onSelectColor(color);
                onClose();
              }}
              className="w-4 h-4 border border-neutral-300 hover:scale-110 hover:z-10 transition-transform rounded-xs"
              title={color}
            />
          ))
        )}
      </div>

      {/* Colores estándar */}
      <div className="text-[11px] font-medium text-neutral-500 mb-1">Colores estándar</div>
      <div className="grid grid-cols-10 gap-1 mb-2">
        {standardColors.map((color) => (
          <button
            key={color}
            style={{ backgroundColor: color }}
            onClick={() => {
              onSelectColor(color);
              onClose();
            }}
            className="w-4 h-4 border border-neutral-300 hover:scale-110 transition-transform rounded-xs"
            title={color}
          />
        ))}
      </div>

      <div className="pt-2 border-t border-neutral-200 text-right">
        <button
          onClick={onClose}
          className="text-[11px] text-neutral-600 hover:text-neutral-900 font-medium"
        >
          Cerrar
        </button>
      </div>
    </div>
  );
};
