import { useCallback, useState, type MouseEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import type { Category } from "../categories";
import CategoryForm from "./CategoryForm";

type SettingsDialogProps = {
  categories: Category[];
  onAddCategory: (category: Category) => Promise<void>;
  onCreateVault: () => void;
  onDeleteCategory: (key: string) => Promise<void>;
  onUpdateCategory: (category: Category) => Promise<void>;
  onChooseVault: () => void;
  onDisconnectVault: () => void;
  onScoreCategoryKeysChange: (keys: string[]) => void;
  storageError: string;
  scoreCategoryKeys: string[];
  vaultPath: string | null;
};

type SettingsSection = "categories" | "storage";

const settingsSections: { id: SettingsSection; label: string }[] = [
  { id: "categories", label: "Categories" },
  { id: "storage", label: "Storage" },
];

export default function SettingsDialog({
  categories,
  onAddCategory,
  onCreateVault,
  onDeleteCategory,
  onUpdateCategory,
  onChooseVault,
  onDisconnectVault,
  onScoreCategoryKeysChange,
  storageError,
  scoreCategoryKeys,
  vaultPath,
}: SettingsDialogProps) {
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<SettingsSection>("categories");
  const [formOpen, setFormOpen] = useState(false);
  const [editingCategoryKey, setEditingCategoryKey] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);

  const openAddForm = useCallback(() => {
    setEditingCategoryKey(null);
    setFormOpen(true);
  }, []);

  const openEditForm = useCallback((category: Category) => {
    setEditingCategoryKey(category.key);
    setFormOpen(true);
  }, []);

  const closeForm = useCallback(() => {
    setFormOpen(false);
    setEditingCategoryKey(null);
  }, []);

  const handleSectionChange = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    const nextSection = event.currentTarget.dataset.section;
    if (nextSection === "categories" || nextSection === "storage") setSection(nextSection);
  }, []);
  const editingCategory = editingCategoryKey
    ? categories.find((category) => category.key === editingCategoryKey)
    : undefined;

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button className="settings-button" type="button" aria-label="Open settings" title="Settings">
          ⚙
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="settings-backdrop">
          <Dialog.Content className="settings-dialog">
            <div className="settings-dialog-header">
              <Dialog.Title className="settings-heading">Settings</Dialog.Title>
              <Dialog.Close asChild>
                <button className="settings-close-button" type="button" aria-label="Close settings">
                  ×
                </button>
              </Dialog.Close>
            </div>
            <div className="settings-dialog-layout">
              <nav className="settings-side-panel" aria-label="Settings sections">
                {settingsSections.map((item) => (
                  <button
                    aria-current={section === item.id ? "page" : undefined}
                    className={section === item.id ? "settings-nav-button active" : "settings-nav-button"}
                    key={item.id}
                    data-section={item.id}
                    onClick={handleSectionChange}
                    type="button"
                  >
                    {item.label}
                  </button>
                ))}
              </nav>

              <div className="settings-content">
                {section === "categories" && (
                  <>
                    <Dialog.Description className="settings-description">
                      Configure the categories you track each day.
                    </Dialog.Description>

                    {formOpen && (
                      <CategoryForm
                        categories={categories}
                        category={editingCategory}
                        key={editingCategoryKey ?? "new"}
                        onCancel={closeForm}
                        onSubmit={editingCategoryKey ? onUpdateCategory : onAddCategory}
                      />
                    )}

                    <section className="settings-categories" aria-label="Configured categories">
                      <div className="category-list-heading">
                        <h3 className="settings-section-heading">Categories</h3>
                        <div className="category-list-actions">
                          <button
                            aria-expanded={filterOpen}
                            className="settings-filter-button"
                            disabled={categories.length === 0}
                            onClick={() => setFilterOpen((open) => !open)}
                            type="button"
                          >
                            Filter
                          </button>
                          {!formOpen && (
                            <button className="settings-add-button" onClick={openAddForm} type="button">Add category</button>
                          )}
                        </div>
                      </div>
                      {filterOpen && (
                        <div className="settings-filter-menu" aria-label="Score categories">
                          {categories.filter((category) => category.type === "numeric").map((category) => (
                            <label className="settings-filter-option" key={category.key}>
                              <input
                                checked={scoreCategoryKeys.length === 0 || scoreCategoryKeys.includes(category.key)}
                                onChange={() => {
                                  const nextKeys = scoreCategoryKeys.length === 0
                                    ? categories
                                      .filter((item) => item.type === "numeric" && item.key !== category.key)
                                      .map((item) => item.key)
                                    : scoreCategoryKeys.includes(category.key)
                                      ? scoreCategoryKeys.filter((key) => key !== category.key)
                                      : [...scoreCategoryKeys, category.key];
                                  onScoreCategoryKeysChange(nextKeys);
                                }}
                                type="checkbox"
                              />
                              {category.name}
                            </label>
                          ))}
                        </div>
                      )}
                      <ul className="settings-category-list">
                        {categories.map((category) => (
                          <li className="settings-category-item" key={category.key}>
                            <div>
                              <strong>{category.name}</strong>
                              {category.description && <span>{category.description}</span>}
                            </div>
                            <div className="settings-category-meta">
                              {category.type === "numeric" && (
                                !(scoreCategoryKeys.length === 0 || scoreCategoryKeys.includes(category.key)) && (
                                  <svg
                                    aria-label={`${category.name} hidden from scores`}
                                    className="score-category-hidden"
                                    role="img"
                                    viewBox="0 0 24 24"
                                  >
                                    <title>{`${category.name} hidden from scores`}</title>
                                    <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
                                    <circle cx="12" cy="12" r="2.5" />
                                    <path d="m3 3 18 18" />
                                  </svg>
                                )
                              )}
                              <button
                                aria-label={`Edit ${category.name}`}
                                className="settings-edit-button"
                                onClick={() => openEditForm(category)}
                                title={`Edit ${category.name}`}
                                type="button"
                              >
                                ✎
                              </button>
                              <button
                                aria-label={`Delete ${category.name}`}
                                className="settings-delete-button"
                                onClick={() => setDeletingCategory(category)}
                                title={`Delete ${category.name}`}
                                type="button"
                              >
                                ×
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </section>
                  </>
                )}
                {section === "storage" && (
                  <section className="settings-storage" aria-labelledby="storage-heading">
                    <Dialog.Description className="settings-description">
                      Choose the folder where your config.json and journal entries are saved.
                    </Dialog.Description>
                    <h3 className="settings-section-heading" id="storage-heading">Vault folder</h3>
                    <div className="storage-path-selector">
                      <p className="storage-path">{vaultPath ?? "No vault configured"}</p>
                      {vaultPath && (
                        <button
                          aria-label="Disconnect vault"
                          className="storage-path-clear"
                          onClick={onDisconnectVault}
                          title="Disconnect vault"
                          type="button"
                        >
                          ×
                        </button>
                      )}
                    </div>
                    {storageError && <p className="settings-error" role="alert">{storageError}</p>}
                    <div className="settings-storage-actions">
                      <button className="settings-submit-button" onClick={onChooseVault} type="button">
                        Change folder
                      </button>
                      <button className="settings-create-button" onClick={onCreateVault} type="button">
                        <span aria-hidden="true" className="button-icon">+</span>
                        Create new vault
                      </button>
                    </div>
                  </section>
                )}
              </div>
            </div>
            <Dialog.Root
              open={deletingCategory !== null}
              onOpenChange={(nextOpen) => {
                if (!nextOpen) setDeletingCategory(null);
              }}
            >
              <Dialog.Portal>
                <Dialog.Overlay className="settings-backdrop">
                  <Dialog.Content className="settings-dialog settings-confirmation-dialog">
                    <Dialog.Title className="settings-heading">Delete category?</Dialog.Title>
                    <Dialog.Description className="settings-description">
                      {deletingCategory && `Delete “${deletingCategory.name}”? This cannot be undone.`}
                    </Dialog.Description>
                    <div className="settings-confirmation-actions">
                      <Dialog.Close asChild>
                        <button className="settings-cancel-button" type="button">Cancel</button>
                      </Dialog.Close>
                      <button
                        className="settings-delete-confirm-button"
                        onClick={async () => {
                          if (!deletingCategory) return;
                          await onDeleteCategory(deletingCategory.key);
                          setDeletingCategory(null);
                        }}
                        type="button"
                      >
                        Delete category
                      </button>
                    </div>
                  </Dialog.Content>
                </Dialog.Overlay>
              </Dialog.Portal>
            </Dialog.Root>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
