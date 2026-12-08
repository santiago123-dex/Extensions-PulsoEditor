export interface PermissionInfo {
  id: string;
  label: string;
  description: string;
  sensitivity: "low" | "medium" | "high";
}

export const PERMISSION_CATALOG: PermissionInfo[] = [
  {
    id: "editor:read",
    label: "Leer el código abierto",
    description: "Puede leer el texto del archivo actual en PulsoEditor.",
    sensitivity: "low",
  },
  {
    id: "editor:write",
    label: "Modificar el código abierto",
    description: "Puede editar, formatear o reemplazar texto en el archivo actual.",
    sensitivity: "medium",
  },
  {
    id: "commands:register",
    label: "Agregar comandos",
    description: "Añade acciones y atajos de teclado a la paleta de comandos.",
    sensitivity: "low",
  },
  {
    id: "statusbar:write",
    label: "Mostrar info en barra de estado",
    description: "Muestra contadores o indicadores en la barra inferior del editor.",
    sensitivity: "low",
  },
  {
    id: "theme:register",
    label: "Agregar temas de colores",
    description: "Registra paletas de colores y estilos visuales para el editor.",
    sensitivity: "low",
  },
  {
    id: "storage:local",
    label: "Guardar configuración local",
    description: "Guarda preferencias propias de la extensión en el navegador o equipo.",
    sensitivity: "low",
  },
  {
    id: "ui:panel",
    label: "Mostrar paneles visuales",
    description: "Puede abrir paneles o vistas auxiliares dentro de PulsoEditor.",
    sensitivity: "medium",
  },
  {
    id: "network:fetch",
    label: "Conexión a internet",
    description: "Puede hacer peticiones HTTP a servidores externos (revisar cuidadosamente).",
    sensitivity: "high",
  },
  {
    id: "filesystem:read",
    label: "Leer archivos del proyecto",
    description: "Puede leer otros archivos de tu carpeta de trabajo.",
    sensitivity: "high",
  },
  {
    id: "filesystem:write",
    label: "Escribir archivos del proyecto",
    description: "Puede crear o modificar archivos en tu disco (requiere revisión estricta).",
    sensitivity: "high",
  },
];

export function describePermission(permId: string): PermissionInfo {
  const found = PERMISSION_CATALOG.find((p) => p.id === permId);
  if (found) return found;
  return {
    id: permId,
    label: permId,
    description: "Permiso personalizado declarado por la extensión.",
    sensitivity: "medium",
  };
}
