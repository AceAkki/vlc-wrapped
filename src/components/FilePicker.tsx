export function FilePicker({ onFile }: { onFile: (f: File) => void }) {
  return (
    <label className="file">
      Choose .db or .json
      <input
        type="file"
        accept=".db,.json"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
    </label>
  );
}
