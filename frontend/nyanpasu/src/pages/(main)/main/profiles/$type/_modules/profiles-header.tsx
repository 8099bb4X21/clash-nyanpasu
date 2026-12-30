import { PageTitle } from '@/components/page-title'
import { useIsCompact } from '@nyanpasu/hooks'
import { ProfileType } from '../../_modules/consts'
import ProfileQuickImport from '../../_modules/profile-quick-import'
import { Route as IndexRoute } from '../index'

export default function ProfilesHeader() {
  const { type } = IndexRoute.useParams()
  const isCompact = useIsCompact()

  const isProfileType = type === ProfileType.Profile
  // The Config page is the app's root hub: on desktop the sidebar already
  // names it, so the large title only adds height. Compact layouts keep it for
  // its back button.
  const showTitle = !isProfileType || isCompact

  return (
    <>
      {showTitle && <PageTitle />}

      {isProfileType && (
        <div className={isCompact ? 'px-4 pb-4' : 'px-4 pt-4 pb-4'}>
          <ProfileQuickImport />
        </div>
      )}
    </>
  )
}
