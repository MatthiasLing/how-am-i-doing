type StorageSetupProps = {
  error?: string;
  onCreateVault: () => void;
  onDismiss: () => void;
  onChooseVault: () => void;
};

export default function StorageSetup({ error, onCreateVault, onDismiss, onChooseVault }: StorageSetupProps) {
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
      <p>Open an existing vault or create a new one.</p>
      {error && <p className="settings-error" role="alert">{error}</p>}
      <div className="storage-setup-actions">
        <button className="storage-create-button" onClick={onCreateVault} type="button">
          <span aria-hidden="true" className="button-icon">+</span>
          Create new vault
        </button>
        <button className="settings-cancel-button" onClick={onChooseVault} type="button">Open existing vault</button>
      </div>
    </section>
  );
}
