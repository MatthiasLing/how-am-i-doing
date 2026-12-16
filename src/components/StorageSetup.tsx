type StorageSetupProps = {
  error?: string;
  onDismiss: () => void;
  onChooseVault: () => void;
};

export default function StorageSetup({ error, onDismiss, onChooseVault }: StorageSetupProps) {
  return (
    <section className="storage-setup" aria-labelledby="storage-setup-heading">
      <button
        aria-label="Dismiss vault setup"
        className="storage-setup-close"
        onClick={onDismiss}
        type="button"
      >
        ×
      </button>
      <h2 id="storage-setup-heading">Choose where your journal lives</h2>
      {error && <p className="settings-error" role="alert">{error}</p>}
      <button onClick={onChooseVault} type="button">Choose vault folder</button>
    </section>
  );
}
