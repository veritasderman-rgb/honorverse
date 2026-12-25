/** Most UI ↔ sim worker (postMessage obal). */
import type { Order, Scenario, SimState, WorkerInMsg, WorkerOutMsg } from '../sim/types'

export class SimBridge {
  private worker: Worker
  /** volá se s každým snapshotem (~20×/s) */
  onSnapshot: ((state: SimState, compression: number) => void) | null = null
  /** chyba workeru (odmítnutá obnova, výjimka) — UI ukáže hlášku */
  onError: ((reason: 'unknownScenario' | 'invalidState' | 'workerCrash', message: string) => void) | null = null
  /** volá se po inicializaci scénáře */
  onReady: ((scenario: Scenario) => void) | null = null

  constructor() {
    this.worker = this.createWorker()
  }

  private createWorker(): Worker {
    const worker = new Worker(new URL('./simWorker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<WorkerOutMsg>) => {
      const msg = e.data
      if (msg.kind === 'snapshot') this.onSnapshot?.(msg.state, msg.compression)
      else if (msg.kind === 'ready') this.onReady?.(msg.scenario)
      else if (msg.kind === 'error') this.onError?.(msg.reason, msg.message)
    }
    worker.onerror = (e: ErrorEvent) => {
      this.onError?.('workerCrash', e.message || 'worker error')
    }
    return worker
  }

  /** zastaví simulaci: ukončí worker (smyčka přestane tikat) a připraví čistý nový */
  halt(): void {
    this.worker.terminate()
    this.worker = this.createWorker()
  }

  /** jazyk pro texty simu — nastavuje main dle getLang() před startem */
  lang: 'cs' | 'en' = 'cs'

  start(scenarioId: string): void {
    this.post({ kind: 'init', scenarioId, lang: this.lang })
  }

  /** spustí custom bitvu (skirmish) z hotového scénáře */
  /** naposledy spuštěný scénář (rozbor po bitvě ho přehrává znovu) */
  scenar: Scenario | null = null

  startScenario(scenario: Scenario): void {
    this.scenar = structuredClone(scenario)
    this.post({ kind: 'init', scenarioId: scenario.id, scenario, lang: this.lang })
  }

  /** obnoví uloženou misi z kompletního stavu simu */
  restore(state: SimState): void {
    this.post({ kind: 'restore', state, lang: this.lang })
  }

  sendOrder(order: Order): void {
    this.post({ kind: 'order', order })
  }

  setCompression(factor: number): void {
    this.post({ kind: 'setCompression', factor })
  }

  requestSnapshot(): void {
    this.post({ kind: 'snapshotRequest' })
  }

  private post(msg: WorkerInMsg): void {
    this.worker.postMessage(msg)
  }
}
