import { BUCKET, admin, handle, requireUser } from './_lib.js'

// Exclui a conta e tudo o que é dela. As tabelas caem em cascata com o usuário.
export const DELETE = (request: Request) =>
  handle(async () => {
    const db = admin()
    const user = await requireUser(request, db)
    const bucket = db.storage.from(BUCKET)
    for (;;) {
      const { data, error } = await bucket.list(user.id, { limit: 500 })
      if (error) throw error
      if (!data.length) break
      const removed = await bucket.remove(data.map((file) => `${user.id}/${file.name}`))
      if (removed.error) throw removed.error
      if (!removed.data.length) throw new Error('Não foi possível remover os arquivos da conta.')
    }
    const { error } = await db.auth.admin.deleteUser(user.id)
    if (error) throw error
    await db.from('logs').insert({ type: 'conta', detail: 'Conta excluída pela própria pessoa' })
    return { deleted: true }
  })
