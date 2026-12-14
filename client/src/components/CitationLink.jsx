import { ExternalLink } from 'lucide-react';

const CitationLink = ({ sourceId, sourceUrl, onInspect }) => {
  if (!sourceUrl && !sourceId) return null;

  return (
    <span className="inline-flex items-center gap-1 ml-1.5">
      {sourceId && onInspect && (
        <button
          type="button"
          onClick={() => onInspect(sourceId)}
          className="text-[11px] font-mono font-semibold text-navy-700 bg-navy-50 hover:bg-navy-100 border border-navy-200 rounded px-1.5 py-0.5 transition"
          title="Inspect source in Evidence Panel"
        >
          [{sourceId}]
        </button>
      )}
      {sourceUrl && (
        <a
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 text-[11px] text-slate-500 hover:text-navy-800 underline decoration-slate-300"
          title={sourceUrl}
        >
          Source
          <ExternalLink className="h-2.5 w-2.5" />
        </a>
      )}
    </span>
  );
};

export default CitationLink;
