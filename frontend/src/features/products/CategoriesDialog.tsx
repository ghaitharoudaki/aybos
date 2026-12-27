import { api } from '@/api/client'
import { useCategories, useSave } from '@/api/queries'
import type { Category } from '@/api/types'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/fields'
import { Notice } from '@/ui/Notice'
import { useToast } from '@/ui/toasts'
import { useForm } from '@/ui/useForm'

export function CategoriesDialog({ onClose }: { onClose: () => void }) {
  const categories = useCategories()
  return (
    <Dialog title="Categories" onClose={onClose}>
      <ul className="mb-6 space-y-2">
        {categories.data?.map((category) => (
          <li key={category.id}>
            <CategoryForm key={category.name} category={category} />
          </li>
        ))}
      </ul>
      {/* The key empties the field again after a category was added. */}
      <CategoryForm key={categories.data?.length} />
    </Dialog>
  )
}

/** One line: renames an existing category, or adds a new one. */
function CategoryForm({ category }: { category?: Category }) {
  const showToast = useToast()
  const save = useSave((name: string) =>
    category ? api.renameCategory(category.id, name) : api.createCategory(name),
  )
  const form = useForm({
    initial: { name: category?.name ?? '' },
    validate: ({ name }) => ({ name: name.trim() ? undefined : 'Enter a name.' }),
    onSubmit: async ({ name }) => {
      const saved = await save.mutateAsync(name.trim())
      showToast(category ? `${category.name} renamed to ${saved.name}.` : `${saved.name} added.`)
    },
  })

  return (
    <form noValidate onSubmit={form.submit}>
      {form.formError && <Notice tone="error">{form.formError}</Notice>}
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <TextField
            label={category ? `Name of ${category.name}` : 'New category'}
            placeholder="e.g. Frozen food"
            {...form.field('name')}
          />
        </div>
        {(!category || form.isDirty) && (
          <Button type="submit" isBusy={form.isSubmitting}>
            {category ? 'Rename' : 'Add category'}
          </Button>
        )}
      </div>
    </form>
  )
}
