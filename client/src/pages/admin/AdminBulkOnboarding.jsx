import BulkOnboardingPanel from '../../components/BulkOnboardingPanel'

function AdminBulkOnboarding() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-[#172B2A]">Bulk Onboarding</h1>
        <p className="text-sm text-[#687B77]">
          Controlled CSV onboarding with strict validation, duplicate checks, and explicit
          confirmation.
        </p>
      </div>
      <BulkOnboardingPanel
        apiPrefix="/admin/bulk-onboarding"
        tokenKey="workcred_admin_access_token"
        canImport={true}
      />
    </div>
  )
}

export default AdminBulkOnboarding
