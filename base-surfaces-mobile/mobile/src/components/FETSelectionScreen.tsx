import { useState, useEffect, useMemo } from 'react';
import { Button, SelectInput, SelectInputOptionContent, ListItem, InfoPrompt } from '@transferwise/components';
import { Check } from '@transferwise/icons';
import { Flag } from '@wise/art';
import { useLanguage } from '../context/Language';
import { useLiveRates } from '../context/LiveRates';
import { BottomSheet } from './BottomSheet';
import './FETSelectionScreen.css';

type ForeignCurrencyDeposit = {
  id: string;
  currency: string;
  amount: number;
  date: string;
  formattedAmount: string;
};

type Props = {
  onProceed: (requiresFET: boolean, linkedDepositId?: string) => void;
  foreignDeposits: ForeignCurrencyDeposit[];
  sourceCurrency: string;
  targetCurrency: string;
  transferAmount: number | null;
};

export function FETSelectionScreen({ onProceed, foreignDeposits, sourceCurrency, targetCurrency, transferAmount }: Props) {
  const { t } = useLanguage();
  const liveRates = useLiveRates();
  const [requiresFET, setRequiresFET] = useState<boolean | null>(null);
  const [selectedDepositId, setSelectedDepositId] = useState<string | null>(null);
  const [autoSelectedId, setAutoSelectedId] = useState<string | null>(null);

  // Scenario logic:
  // 1. If both source and target are THB → show all deposits (no filtering), compare via exchange rate
  // 2. If source is not THB → prioritize matching currency, grey out others, compare directly
  // 3. Mark deposits as ineligible if deposit amount < transfer amount (after conversion)
  const isBothTHB = sourceCurrency === 'THB' && targetCurrency === 'THB';

  // Helper: convert deposit amount to comparison currency
  const getDepositComparisonAmount = (deposit: ForeignCurrencyDeposit): number => {
    if (isBothTHB) {
      // THB→THB: convert deposit foreign currency to THB
      const rate = liveRates[deposit.currency] || 1;
      return deposit.amount * rate;
    } else {
      // Foreign→THB: use deposit amount directly if currencies match
      return deposit.amount;
    }
  };

  // Helper: check if deposit is eligible (amount >= transfer amount)
  const isDepositEligible = (deposit: ForeignCurrencyDeposit): boolean => {
    if (!transferAmount) return true; // No transfer amount set, all eligible
    const comparisonAmount = getDepositComparisonAmount(deposit);
    return comparisonAmount >= transferAmount;
  };

  // Categorize deposits
  const { eligibleMatchingDeposits, ineligibleMatchingDeposits, eligibleNonMatchingDeposits, ineligibleNonMatchingDeposits } = useMemo(() => {
    const matching = isBothTHB
      ? foreignDeposits
      : foreignDeposits.filter(d => d.currency === sourceCurrency);
    const nonMatching = isBothTHB
      ? []
      : foreignDeposits.filter(d => d.currency !== sourceCurrency);

    return {
      eligibleMatchingDeposits: matching.filter(isDepositEligible),
      ineligibleMatchingDeposits: matching.filter(d => !isDepositEligible(d)),
      eligibleNonMatchingDeposits: nonMatching.filter(isDepositEligible),
      ineligibleNonMatchingDeposits: nonMatching.filter(d => !isDepositEligible(d)),
    };
  }, [foreignDeposits, sourceCurrency, isBothTHB, transferAmount, liveRates]);

  const matchingDeposits = [...eligibleMatchingDeposits, ...ineligibleMatchingDeposits];
  const nonMatchingDeposits = [...eligibleNonMatchingDeposits, ...ineligibleNonMatchingDeposits];

  const [showFETSheet, setShowFETSheet] = useState(false);
  const [showDepositSheet, setShowDepositSheet] = useState(false);

  // Auto-selection logic for Scenario 2:
  // 1. If only 1 eligible matching deposit → auto-select it
  // 2. If multiple eligible matching deposits → select closest in value to transfer amount
  // 3. If equal amounts → select earlier deposit (first in list)
  // 4. Never auto-select ineligible deposits
  useEffect(() => {
    // Only auto-select if:
    // - FET is required (yes)
    // - There are eligible matching deposits
    // - No deposit is currently selected
    // - Not in THB→THB scenario (we don't auto-select for domestic)
    if (requiresFET === true && eligibleMatchingDeposits.length > 0 && !selectedDepositId && !isBothTHB) {
      let autoSelectedId: string;

      if (eligibleMatchingDeposits.length === 1) {
        // Rule 1: Only one eligible matching deposit → select it
        autoSelectedId = eligibleMatchingDeposits[0].id;
      } else {
        // Rule 2 & 3: Multiple deposits → find closest to transfer amount
        const sortedByCloseness = [...eligibleMatchingDeposits].sort((a, b) => {
          if (!transferAmount) {
            // No transfer amount, just pick the first one (earliest)
            return 0;
          }
          const diffA = Math.abs(a.amount - transferAmount);
          const diffB = Math.abs(b.amount - transferAmount);

          if (diffA === diffB) {
            // Rule 3: Equal difference → select earlier deposit
            // They're already in chronological order (most recent first)
            return 0;
          }

          // Rule 2: Select closest in value
          return diffA - diffB;
        });
        autoSelectedId = sortedByCloseness[0].id;
      }

      setSelectedDepositId(autoSelectedId);
      setAutoSelectedId(autoSelectedId);
    }
  }, [requiresFET, eligibleMatchingDeposits, selectedDepositId, isBothTHB, transferAmount]);

  const handleFETSelect = (value: boolean) => {
    setRequiresFET(value);
    setSelectedDepositId(null); // Reset deposit selection when FET requirement changes
    setAutoSelectedId(null); // Reset auto-selection tracking
    setShowFETSheet(false);
  };

  const handleDepositSelect = (depositId: string) => {
    setSelectedDepositId(depositId);
    // If user manually selects a different deposit, clear the auto-selected flag
    if (depositId !== autoSelectedId) {
      setAutoSelectedId(null);
    }
    setShowDepositSheet(false);
  };

  const handleProceed = () => {
    if (requiresFET === null) return;
    onProceed(requiresFET, requiresFET ? selectedDepositId || undefined : undefined);
  };

  const canProceed = requiresFET !== null && (requiresFET === false || (requiresFET === true && selectedDepositId !== null));

  const selectedDeposit = foreignDeposits.find(d => d.id === selectedDepositId);

  return (
    <div className="fet-selection-screen">
      <div className="fet-selection-screen__content">
        <h2 className="np-text-title-screen fet-selection-screen__title">
          {t('send.fetSelectionTitle')}
        </h2>

        <p className="np-text-body-large fet-selection-screen__description">
          {t('send.fetSelectionDescription')}
        </p>

        <div className="fet-selection-screen__form">
          {/* FET Requirement Question */}
          <div className="fet-selection-screen__field">
            <div className="wise-sheet-select-wrap" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowFETSheet(true); }}>
              <SelectInput
                label={t('send.fetRequiredQuestion')}
                placeholder={t('send.fetSelectOption')}
                value={requiresFET === null ? '' : requiresFET ? 'yes' : 'no'}
                onChange={() => {}}
                required
                items={[
                  { type: 'option', value: 'no' },
                  { type: 'option', value: 'yes' },
                ]}
                renderValue={(val) => {
                  if (!val || val === '') return <SelectInputOptionContent title="" />;
                  return <SelectInputOptionContent title={val === 'yes' ? t('send.fetYes') : t('send.fetNo')} />;
                }}
              />
            </div>
          </div>

          {/* Foreign Currency Deposit Selection - only shown if FET is required */}
          {requiresFET === true && (
            <div className="fet-selection-screen__field fet-selection-screen__field--deposit">
              <h3 className="np-text-title-subsection fet-selection-screen__deposit-header">
                {t('send.fetSelectDepositLabel')}
              </h3>
              <p className="np-text-body-small fet-selection-screen__deposit-description">
                {t('send.fetSelectDepositDescription')}
              </p>
              <div className="wise-sheet-select-wrap" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowDepositSheet(true); }}>
                <SelectInput
                  label=""
                  placeholder={t('send.fetSelectDepositPlaceholder')}
                  value={selectedDepositId || ''}
                  onChange={() => {}}
                  required
                  items={foreignDeposits.map(d => ({ type: 'option' as const, value: d.id }))}
                  renderValue={(val) => {
                    const deposit = foreignDeposits.find(d => d.id === val);
                    if (!deposit) return <SelectInputOptionContent title="" />;
                    return (
                      <div className="fet-deposit-option-selected">
                        <Flag code={deposit.currency} loading="eager" />
                        <span>{deposit.currency} {deposit.formattedAmount}</span>
                      </div>
                    );
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="fet-selection-screen__actions">
        <Button
          v2
          size="lg"
          priority="primary"
          block
          disabled={!canProceed}
          onClick={handleProceed}
        >
          {t('send.continue')}
        </Button>
      </div>

      {/* FET Requirement Bottom Sheet */}
      <BottomSheet
        open={showFETSheet}
        onClose={() => setShowFETSheet(false)}
        title={t('send.fetRequiredQuestion')}
      >
        <div style={{ padding: '0 16px' }}>
          <ListItem
            title={t('send.fetNo')}
            control={
              <ListItem.Radio
                name="fet-required"
                value="no"
                checked={requiresFET === false}
                onChange={() => { handleFETSelect(false); }}
              />
            }
          />
          <ListItem
            title={t('send.fetYes')}
            control={
              <ListItem.Radio
                name="fet-required"
                value="yes"
                checked={requiresFET === true}
                onChange={() => { handleFETSelect(true); }}
              />
            }
          />
        </div>
      </BottomSheet>

      {/* Foreign Currency Deposit Bottom Sheet */}
      <BottomSheet
        open={showDepositSheet}
        onClose={() => setShowDepositSheet(false)}
        title={t('send.fetSelectDepositLabel')}
      >
        <div style={{ padding: '0 16px' }}>
          {/* No Deposits Warning Banner (only show if not THB→THB and no matching deposits) */}
          {!isBothTHB && matchingDeposits.length === 0 && (
            <div style={{ marginBottom: '16px' }}>
              <InfoPrompt
                sentiment="warning"
                description={t('send.fetNoDepositsWarning', { currency: sourceCurrency })}
              />
            </div>
          )}

          {/* Eligible Matching Currency Deposits */}
          {eligibleMatchingDeposits.map((deposit) => {
            const comparisonAmount = getDepositComparisonAmount(deposit);
            const showExchangeRate = isBothTHB && deposit.currency !== 'THB';
            const rate = liveRates[deposit.currency] || 1;

            return (
              <ListItem
                key={deposit.id}
                title={
                  <div className="fet-deposit-option">
                    <div className="fet-deposit-option__info">
                      <span className="np-text-body-default-bold">{deposit.currency}</span>
                      <span className="np-text-body-small fet-deposit-option__date">
                        {deposit.date}
                        {deposit.id === autoSelectedId && autoSelectedId === selectedDepositId && (
                          <span className="fet-deposit-auto-badge"> · {t('send.fetAutoSelected')}</span>
                        )}
                      </span>
                      {showExchangeRate && (
                        <span className="np-text-body-small fet-deposit-option__exchange">
                          {deposit.formattedAmount} × {rate.toFixed(4)} = ฿{comparisonAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      )}
                    </div>
                    <span className="np-text-body-default-bold">{deposit.formattedAmount}</span>
                  </div>
                }
                media={
                  <ListItem.AvatarView size={40}>
                    <Flag code={deposit.currency} loading="eager" />
                  </ListItem.AvatarView>
                }
                control={
                  <ListItem.Radio
                    name="fet-deposit"
                    value={deposit.id}
                    checked={selectedDepositId === deposit.id}
                    onChange={() => { handleDepositSelect(deposit.id); }}
                  />
                }
              />
            );
          })}

          {/* Ineligible Matching Currency Deposits */}
          {ineligibleMatchingDeposits.length > 0 && (
            <>
              <div className="fet-deposit-divider">
                <h4 className="np-text-title-group fet-deposit-divider__title">
                  {t('send.fetIneligibleHeader')}
                </h4>
                <p className="np-text-body-small fet-deposit-divider__description">
                  {t('send.fetIneligibleDescription')}
                </p>
              </div>
              {ineligibleMatchingDeposits.map((deposit) => {
                const comparisonAmount = getDepositComparisonAmount(deposit);
                const showExchangeRate = isBothTHB && deposit.currency !== 'THB';
                const rate = liveRates[deposit.currency] || 1;

                return (
                  <div key={deposit.id} className="fet-deposit-item--disabled">
                    <ListItem
                      title={
                        <div className="fet-deposit-option fet-deposit-option--disabled">
                          <div className="fet-deposit-option__info">
                            <span className="np-text-body-default-bold">{deposit.currency}</span>
                            <span className="np-text-body-small fet-deposit-option__date">{deposit.date}</span>
                            {showExchangeRate && (
                              <span className="np-text-body-small fet-deposit-option__exchange">
                                {deposit.formattedAmount} × {rate.toFixed(4)} = ฿{comparisonAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                            )}
                          </div>
                          <span className="np-text-body-default-bold">{deposit.formattedAmount}</span>
                        </div>
                      }
                      media={
                        <ListItem.AvatarView size={40}>
                          <Flag code={deposit.currency} loading="eager" />
                        </ListItem.AvatarView>
                      }
                    />
                  </div>
                );
              })}
            </>
          )}

          {/* Non-Matching Currency Deposits (Greyed Out) */}
          {(eligibleNonMatchingDeposits.length > 0 || ineligibleNonMatchingDeposits.length > 0) && (
            <>
              <div className="fet-deposit-divider">
                <h4 className="np-text-title-group fet-deposit-divider__title">
                  {t('send.fetDifferentCurrencyHeader')}
                </h4>
                <p className="np-text-body-small fet-deposit-divider__description">
                  {t('send.fetDifferentCurrencyDescription')}
                </p>
              </div>
              {eligibleNonMatchingDeposits.map((deposit) => (
                <div key={deposit.id} className="fet-deposit-item--disabled">
                  <ListItem
                    title={
                      <div className="fet-deposit-option fet-deposit-option--disabled">
                        <div className="fet-deposit-option__info">
                          <span className="np-text-body-default-bold">{deposit.currency}</span>
                          <span className="np-text-body-small fet-deposit-option__date">{deposit.date}</span>
                        </div>
                        <span className="np-text-body-default-bold">{deposit.formattedAmount}</span>
                      </div>
                    }
                    media={
                      <ListItem.AvatarView size={40}>
                        <Flag code={deposit.currency} loading="eager" />
                      </ListItem.AvatarView>
                    }
                  />
                </div>
              ))}
              {ineligibleNonMatchingDeposits.map((deposit) => (
                <div key={deposit.id} className="fet-deposit-item--disabled">
                  <ListItem
                    title={
                      <div className="fet-deposit-option fet-deposit-option--disabled">
                        <div className="fet-deposit-option__info">
                          <span className="np-text-body-default-bold">{deposit.currency}</span>
                          <span className="np-text-body-small fet-deposit-option__date">{deposit.date}</span>
                        </div>
                        <span className="np-text-body-default-bold">{deposit.formattedAmount}</span>
                      </div>
                    }
                    media={
                      <ListItem.AvatarView size={40}>
                        <Flag code={deposit.currency} loading="eager" />
                      </ListItem.AvatarView>
                    }
                  />
                </div>
              ))}
            </>
          )}
        </div>
      </BottomSheet>
    </div>
  );
}
