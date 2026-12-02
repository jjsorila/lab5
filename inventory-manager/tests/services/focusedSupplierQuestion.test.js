import { expect, it, vi } from 'vitest';
import { answerFocusedQuestion } from '../../src/services/supplierAgent/focusedQuestion.js';

const query = 'Which supplier has the most copies of GTA 6?';
const offer = { supplier: 'Apex', name: 'GTA 6', sku: 'GAME-GTA6', stock: 5, found: true, reachable: true };
function setup(suppliers, complete = true) {
  const supplierClient = { getSupplierProductStock: vi.fn(async () => ({ suppliers, complete })) };
  return { supplierNames:['Apex'], supplierClient, chooseTool:vi.fn(async () => true), onTool:vi.fn() };
}

it('preserves ties and does not choose a winner from a partial snapshot', async () => {
  const rows = [offer, { ...offer, supplier:'Nexus' }];
  expect((await answerFocusedQuestion(query, setup(rows))).reply).toContain('Apex and Nexus tie');
  expect((await answerFocusedQuestion(query, setup(rows, false))).reply).toMatch(/check every supplier/);
});

it('distinguishes a missing, ambiguous or out-of-stock title', async () => {
  expect((await answerFocusedQuestion(query, setup([]))).reply).toMatch(/None of the suppliers list/);
  expect((await answerFocusedQuestion(query, setup([{...offer, ambiguous:true, found:false}]))).reply).toMatch(/exact game/);
  expect((await answerFocusedQuestion(query, setup([{...offer, stock:0}]))).reply).toMatch(/out of stock/);
});

it('leaves multi-part requests and failed tool selection to the general agent', async () => {
  const options = setup([offer]);
  expect(await answerFocusedQuestion('Which supplier has the most copies of GTA 6 and Elden Ring?', options)).toBeNull();
  options.chooseTool.mockResolvedValue(false);
  expect(await answerFocusedQuestion(query,options)).toBeNull();
  expect(options.supplierClient.getSupplierProductStock).not.toHaveBeenCalled();
});
