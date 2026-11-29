// ABOUTME: Tests that a model id from the web-rag-chat-model flag resolves to a model the budget can price.
// ABOUTME: Anything unpriced falls back to the default model, so the spend ledger never uses the wrong prices.
import { resolveAnswerModel } from '@/lib/ask/answerModel';

describe('resolveAnswerModel', () => {
    let consoleError;

    beforeEach(() => {
        consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => consoleError.mockRestore());

    it('prices gpt-6-luna', () => {
        expect(resolveAnswerModel('gpt-6-luna')).toEqual({
            id: 'gpt-6-luna',
            prices: { input: 0.10, cachedInput: 0.01, output: 0.50 }
        });
        expect(consoleError).not.toHaveBeenCalled();
    });

    it('prices gpt-5.6-luna', () => {
        expect(resolveAnswerModel('gpt-5.6-luna')).toEqual({
            id: 'gpt-5.6-luna',
            prices: { input: 0.20, cachedInput: 0.02, output: 1.20 }
        });
    });

    it.each(['gpt-7-ultra', '', undefined, null, 42, { id: 'gpt-6-luna' }])(
        'falls back to gpt-6-luna and logs for the unpriced value %p',
        (value) => {
            expect(resolveAnswerModel(value).id).toBe('gpt-6-luna');
            expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('web-rag-chat-model'));
        }
    );

    it('does not treat inherited object keys as models', () => {
        expect(resolveAnswerModel('constructor').id).toBe('gpt-6-luna');
        expect(resolveAnswerModel('toString').id).toBe('gpt-6-luna');
    });
});
