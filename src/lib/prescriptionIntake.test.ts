import { describe, expect, it } from 'vitest'
import { autoPrescriptionName, splitCaseText } from './prescriptionIntake'
import { parsePrescription } from './prescriptionParse'
import { analyzePrescriptionLocal } from './prescriptionAnalysis'

const caseText = `不自主眨眼、清嗓子；舌微红，苔白腻，无华。
西医：抽动障碍；
中医：小儿抽动症［肝旺脾虚证］；
处方：射干6g、郁金6g、蜜炙枇杷叶9g、淡豆豉6g、小通草4g、姜厚朴9g、茯苓9g、玄参6g、桔梗9g、甘草6g、槟榔9g、防风9g、炒僵蚕6g、地龙6g、醋北柴胡10g、白芍9g、炒蒺藜9g。`

describe('整段病案拆分', () => {
  it('一段病案能拆出 17 味药和症状', () => {
    const intake = splitCaseText(caseText)
    expect(intake.herbCount).toBe(17)
    const names = parsePrescription(intake.herbText).map((herb) => herb.name)
    expect(names).toContain('射干')
    expect(names).toContain('郁金')
    expect(names).toContain('枇杷')
    expect(names).toContain('香豉')
    expect(names).toContain('小通草')
    expect(names).toContain('姜厚朴')

    expect(intake.symptomText).toContain('不自主眨眼')
    expect(intake.symptomText).toContain('清嗓子')
    expect(intake.symptomText).toContain('舌微红')
    expect(intake.symptomText).toContain('抽动障碍')
    expect(intake.herbText).not.toContain('不自主眨眼')

    const analysis = analyzePrescriptionLocal(intake.herbText)
    expect(analysis.primary?.formula.name).toBe('上焦宣痹汤')
    expect(analysis.primary?.isWeak).toBe(false)
  })

  it('数字后没有剂量单位的症状不误判为药', () => {
    const intake = splitCaseText('失眠3年，每日1剂，纳差；处方：桂枝9g、白芍9g')
    expect(intake.herbCount).toBe(2)
    expect(intake.symptomText).toContain('失眠3年')
    expect(intake.symptomText).toContain('每日1剂')
    expect(intake.herbText).not.toContain('失眠')
  })

  it('没有方名也能拆，并自动生成记录名', () => {
    const intake = splitCaseText('眨眼、清嗓子。方用：柴胡10g、白芍9g、甘草6g')
    expect(intake.herbCount).toBe(3)
    const name = autoPrescriptionName(intake.herbText, new Date(2026, 11, 5))
    expect(name).toContain('柴胡')
    expect(name).toContain('12月5日')
  })
})
