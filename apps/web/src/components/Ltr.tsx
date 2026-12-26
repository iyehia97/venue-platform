/** Phone numbers, emails, references and codes: always read left to right, also inside Arabic text. */
export function Ltr({ children }: { children: React.ReactNode }) {
  return <bdi dir="ltr">{children}</bdi>;
}
