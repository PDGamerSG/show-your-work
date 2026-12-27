# The five factors, and the best case against each

Our own tests come from [practice](../reports/development.md), 2005 to 2016, and [the final test](../reports/final.md), 2017 to 2026. "Fakes" are the same votes on the wrong dates.

| Factor | Practice: fakes beaten | Final test: fakes beaten | Final verdict |
|---|---|---|---|
| Trend | 721 of 999 | 775 of 999 | Can't tell |
| Carry | 270 of 999 | 982 of 999 | Can't tell |
| Value | 315 of 999 | 999 of 999 | Better than luck |
| Storm | 982 of 999 | 356 of 999 | No better than luck |
| Crowd | 545 of 999 | 823 of 999 | Can't tell |

**The order turned over.** Storm looked best in practice and was worst in the final test. Value looked useless in practice and beat every fake in the final test. If we had dropped the factors that failed in practice, we would have dropped the two that did best later. That is why no single period should be trusted, including the good one.

## Trend

A rising currency often keeps rising for months, because news and money move through markets slowly.

- **For:** Menkhoff and others found gaps of up to 10% a year between past winners and losers across 48 currencies ([BIS paper 366](https://www.bis.org/publications/working-paper-366-currency-momentum-strategies.pdf)).
- **Against:** Hutchinson and others tested currency trend after it was published and found it lost money ([2022](https://repository.adu.ac.ae/bitstreams/4912355c-88d1-434c-a489-e44e6ba6494b/download)).
- **In practice:** beat 721 of 999 fakes. Can't tell.

## Carry

A currency that pays more interest rewards you for holding it. The price is the risk of a sudden fall.

- **For:** the managers of Norway's state fund report 5.3% a year for large currencies from 1999 to 2013 ([NBIM, 2014](https://www.nbim.no/globalassets/documents/dicussion-paper/2014/discussionnote_currency-carry-trade.pdf)).
- **Against:** a real carry fund made only about 0.5% in total from 2007 to 2016 ([its 2016 report](https://www.sec.gov/Archives/edgar/data/0001354730/000156459017002934/dbv-10k_20161231.htm)).
- **In practice:** beat 270 of 999 fakes. No better than luck.
- **How ours differs:** funds rank currencies against each other. Ours compares each one with the dollar, so it leans on the dollar more.

## Value

A currency that has become very cheap after inflation tends to recover, slowly.

- **For:** Menkhoff and others found a clear reward for simple real-exchange-rate value ([Currency Value](https://openaccess.city.ac.uk/id/eprint/14851/13/FXVALUE_Rev3_cepr.pdf)).
- **Against:** after publication the reward was positive but too small to tell from luck ([Hutchinson and others](https://repository.adu.ac.ae/bitstreams/4912355c-88d1-434c-a489-e44e6ba6494b/download)).
- **In practice:** beat 315 of 999 fakes. No better than luck.
- **In the final test:** beat all 999. 74% of the gain came from 2017, so it leans on one year. It advanced in one period and not the other, so by our rule it is not promoted.

## Storm

When currency moves become unusually large, Carry tends to crash. Storm votes against Carry on those days, so the two cancel.

- **Be clear about what it is:** Storm is Carry's off switch, not a separate opinion. The system has four opinions and one switch. Silencing Carry on stormy days would give exactly the same account.
- **Firms do this:** a UBS currency index from 2009 turned carry around when its volatility score passed a limit ([prospectus](https://www.sec.gov/Archives/edgar/data/1114446/000139340109000609/c167020_69544-424b2.htm)). Campbell & Company said in 2013 that it switches carry off when risk rises ([profile](https://thehedgefundjournal.com/campbell-company/)).
- **For:** Mulder and Tims found that skipping carry in wild months helped in nearly every setting they tried ([2018](https://repub.eur.nl/pub/105278/RePub-105278.pdf)).
- **Against:** Egbers and Swinkels counted every rule they had tried and found no gain they could tell from luck ([2015](https://econpapers.repec.org/RePEc:eee:jbfina:v:59:y:2015:i:c:p:14-26)).
- **In practice:** beat 982 of 999 fakes, which is not enough after correcting for five tries. 80% of the gain came from 2008. Can't tell.
- **In the final test:** beat 356 of 999. It lost money in the 2020 panic, because Carry's vote would have been right. No better than luck.

## Crowd

This one is our own rule. When everyone holds the same bet and some people start to leave, the rest may have to follow.

- **Where it came from:** a crowded room with one door. Being crowded is not the danger. People starting to leave is. The source is unusual for a trading signal: the US regulator's weekly report of who holds what.
- **For:** Brunnermeier, Nagel and Pedersen link currency crashes to carry traders rushing out together ([paper](https://www.aqr.com/insights/research/working-paper/carry-trades-and-currency-crashes)).
- **Against:** a New York Fed study found that these positions move with exchange rates in the same week but do not predict the next one ([Klitgaard and Weir](https://www.newyorkfed.org/medialibrary/media/research/epr/04v10n1/0405klitpdf.pdf)).
- **In practice:** beat 545 of 999 fakes. Can't tell.

## Was the practice loss normal?

It fits the period. After publication, the large study above found small losses for both carry and trend in currencies. Our system lost 7.3% in total over twelve years, most of it in costs. That is weak, but it is what these factors did for others too.

One comparison is not clean: when we remove Carry, Storm keeps voting against it. Removing both together costs more than the Carry line in the report suggests.
