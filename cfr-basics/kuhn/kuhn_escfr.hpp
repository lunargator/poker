#pragma once

#include "../../include.hpp"
#include "kuhn_strategy.hpp"

class KuhnStrategy_ESCFR : public KuhnStrategy { 
    class Node { 
        public: 
        string infoSet; 
        Strategy regretSum{}, strategy{}, strategySum{}; 

        Strategy& GetStrategy() { 
            transform(regretSum.begin(), regretSum.end(), strategy.begin(),[](double x) { return x; }); 
            strategy = Normalize(strategy);
            return strategy; 
        }
        Strategy GetAvgStrategy() const { return Normalize(strategySum); } 

        Node() { strategy = Normalize(strategy); }
    };
    
    private: 
    mutable map<string, Node> mp; 
    const string name = "escfr"; 

    public: 
    Strategy GetStrategy(const string &state) const override { 
        auto it = mp.find(state); 
        if(it == mp.end()) return Normalize(Strategy{}); 
        return it->second.GetAvgStrategy(); 
    }
    const string GetName() const override { return name; }

    double escfr(array<int, C> cards, string h, int player, mt19937 &rng) override { 
        int p = static_cast<int>(h.size()) % 2; int op = 1 - p; 

        if(h.size() > 1) { 
            if(h[h.size() - 2] == h[h.size() - 1]) 
                return (cards[p] > cards[op] ? 1 : -1) * (h[h.size() - 1] == 'b' ? 2 : 1); 
            else if(h[h.size() - 1] == 'p') return 1; 
        }

        string infoSet = static_cast<char>(cards[p] + '0') + h; 
        Node& node = mp[infoSet];

        Strategy strategy = node.GetStrategy(); 
        if(player != p) {
            for(int i = 0; i < N; i++) node.strategySum[i] += node.strategy[i]; 
            uniform_real_distribution<double> real_dist{0.0, 1.0};
            string nh = h + (real_dist(rng) < node.strategy[0] ? 'p' : 'b'); 
            return -escfr(cards, nh, player, rng); 
        }
        
        Strategy util{}; 
        double nodeUtil = 0; 
        for(int i = 0; i < N; i++) { 
            string nh = h + (i == 0 ? 'p' : 'b'); 
            util[i] = -escfr(cards, nh, player, rng);
            nodeUtil += util[i] * strategy[i]; 
        }

        for(int i = 0; i < N; i++) { 
            double regret = util[i] - nodeUtil; 
            node.regretSum[i] += regret; 
        }

        return nodeUtil; 
    }
    
    void ds(double positiveDiscount, double negativeDiscount, double strategyDiscount) override { 
        for(auto &[_, node] : mp) { 
            for(int i = 0; i < N; i++) {
                node.regretSum[i] *= (node.regretSum[i] > 0 ? positiveDiscount : negativeDiscount); 
                node.strategySum[i] *= strategyDiscount; 
            }
        }
    }
};