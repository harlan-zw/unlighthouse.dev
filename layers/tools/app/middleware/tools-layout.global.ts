import { isIndividualToolPath } from '../utils/tool-sidebar'

export default defineNuxtRouteMiddleware((to) => {
  if (isIndividualToolPath(to.path)) {
    setPageLayout('tools')
  }
  else if (to.path === '/tools' || to.path === '/tools/') {
    setPageLayout('default')
  }
})
