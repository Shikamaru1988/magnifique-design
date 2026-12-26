import type { DiagnosticProject } from '../../../../../../packages/shared/types.ts';

interface ProjectListSidebarProps {
  projects: DiagnosticProject[];
  activeId: string;
  onSelect: (id: string) => void;
}

export function ProjectListSidebar({
  projects,
  activeId,
  onSelect,
}: ProjectListSidebarProps) {
  return (
    <div className="lg:col-span-4 border border-[#E5E2DC] dark:border-[#232834] rounded-xl bg-white dark:bg-[#14171F] divide-y divide-[#E5E2DC] dark:divide-[#232834]">
      {projects.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onSelect(p.id)}
          className={`w-full p-4 text-start transition-colors hover:bg-[#F8F7F4] dark:hover:bg-[#1C202B] ${
            activeId === p.id ? 'bg-[#F8F7F4] dark:bg-[#1C202B]' : ''
          }`}
        >
          <div className="flex items-center justify-between text-xs font-mono-tabular">
            <span className="font-semibold text-[#9C5B25]">{p.reference}</span>
            <span>{p.progressPercent}%</span>
          </div>
          <div className="text-sm font-semibold mt-1">{p.name}</div>
          <div className="text-xs text-[#5C606B] dark:text-[#9BA1AE]">
            {p.clientName} · {p.status}
          </div>
        </button>
      ))}
    </div>
  );
}
