export function panelStyles(colors, font, spacing, radius) {
  return {
    stack: { display: 'flex', flexDirection: 'column', gap: spacing[4] },
    row: { display: 'flex', gap: spacing[2], flexWrap: 'wrap', alignItems: 'center' },
    label: { fontSize: font.size.base, color: colors.textMuted, fontWeight: font.weight.medium },
    input: {
      background: colors.inputBg, border: `1px solid ${colors.border}`, color: colors.text,
      borderRadius: radius.sm, padding: `0 ${spacing[3]}`, fontSize: '16px',
      fontFamily: font.family, width: '100%', boxSizing: 'border-box',
      outline: 'none', minHeight: '44px',
    },
    chip: {
      border: `1px solid ${colors.border}`, borderRadius: radius.full, minHeight: '44px',
      padding: `0 ${spacing[4]}`, display: 'inline-flex', alignItems: 'center',
      gap: spacing[1], fontSize: font.size.base, cursor: 'pointer',
      fontFamily: font.family, transition: 'all 0.12s ease',
      background: colors.chipBg, color: colors.text,
    },
    primaryBtn: {
      background: colors.accent, border: 'none', color: '#fff', borderRadius: radius.md,
      minHeight: '48px', padding: `0 ${spacing[4]}`, fontSize: font.size.base,
      fontFamily: font.family, fontWeight: font.weight.semibold, cursor: 'pointer',
      width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: spacing[2],
    },
    ghostBtn: {
      background: 'none', border: `1px solid ${colors.border}`, color: colors.text,
      borderRadius: radius.md, minHeight: '44px', padding: `0 ${spacing[3]}`,
      fontSize: font.size.base, fontFamily: font.family, cursor: 'pointer',
      display: 'inline-flex', alignItems: 'center', gap: spacing[2],
    },
  }
}
