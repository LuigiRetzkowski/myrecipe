export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--bg-base)' }}>
      <div className="w-full max-w-md px-4">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold" style={{ color: 'var(--accent)' }}>MyRecipe</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            You are an adult now. You decide what you eat — and you can eat anything in the world.
          </p>
        </div>
        {children}
      </div>
    </div>
  )
}
