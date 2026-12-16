import api from '@/api'

/**
 * Liste des permissions, à plat et groupées par préfixe.
 *
 * @endpoint GET /api/admin/permissions
 * @laravel-route admin.permissions.index
 * @backend Modules\Admin\Http\Controllers\PermissionController@index
 * @request aucun
 * @response { list: {id, name}[], grouped: {group: string, items: string[]}[] }
 * @errors 401 non connecté, 403 droit permissions.view manquant
 * @used-by-page /admin/users (UsersView.vue) — permissions directes d'un compte
 */
export function fetchPermissions() {
  return api.get('/admin/permissions')
}
