import snscrape.modules.twitter as sntwitter
import pandas as pd
df = pd.DataFrame(itertools.islice(sntwitter.TwitterSearchScraper(
    '"data science"').get_items(), 100))
print(df.head())
