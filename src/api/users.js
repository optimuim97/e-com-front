import api from '@/api'

/**
 * Liste paginée des comptes (clients, livreurs, équipe), avec leurs commandes cumulées.
 *
 * @endpoint GET /api/admin/users
 * @laravel-route admin.users.index
 * @backend Modules\Admin\Http\Controllers\UserController@index
 * @request { page?: number, search?: string, role?: string }
 * @response UserAdminResource[] (paginateur Laravel : data, current_page, last_page, total)
 * @errors 401 non connecté, 403 droit customers.view manquant, 422 filtre invalide
 * @business-rule RG-001
 * @used-by-page /admin/users (UsersView.vue)
 */
export function fetchUsers(params) {
  return api.get('/admin/users', { params })
}

/**
 * Crée un compte.
 *
 * @endpoint POST /api/admin/users
 * @laravel-route admin.users.store
 * @backend Modules\Admin\Http\Controllers\UserController@store
 * @request { name: string, email?: string, username?: string, password: string, phone?: string, role: string }
 * @response UserAdminResource (201)
 * @errors 401 non connecté, 403 droit users.create manquant, 422 données invalides
 * @business-rule RG-001
 * @used-by-page /admin/users (UsersView.vue)
 */
export function createUser(payload) {
  return api.post('/admin/users', payload)
}

/**
 * Modifie un compte : identité, mot de passe, rôle et permissions directes.
 *
 * @endpoint PUT /api/admin/users/{id}
 * @laravel-route admin.users.update
 * @backend Modules\Admin\Http\Controllers\UserController@update
 * @request { name?: string, email?: string, username?: string, password?: string, phone?: string, role?: string, permissions?: string[] }
 * @response UserAdminResource
 * @errors 401 non connecté, 403 droit users.edit manquant, 404 compte inconnu, 422 données invalides
 * @business-rule RG-001
 * @used-by-page /admin/users (UsersView.vue)
 */
export function updateUser(id, payload) {
  return api.put(`/admin/users/${id}`, payload)
}

/**
 * Supprime un compte (jamais le sien).
 *
 * @endpoint DELETE /api/admin/users/{id}
 * @laravel-route admin.users.destroy
 * @backend Modules\Admin\Http\Controllers\UserController@destroy
 * @request aucun
 * @response { message: string }
 * @errors 401 non connecté, 403 droit users.delete manquant ou compte de l'utilisateur connecté, 404 compte inconnu
 * @business-rule RG-001
 * @used-by-page /admin/users (UsersView.vue)
 */
export function deleteUser(id) {
  return api.delete(`/admin/users/${id}`)
}
